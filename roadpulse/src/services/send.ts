import * as Clipboard from 'expo-clipboard';
import * as MailComposer from 'expo-mail-composer';
import * as WebBrowser from 'expo-web-browser';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { Linking, Platform } from 'react-native';
import { buildBody, buildShortText, buildSubject, googleMapsUrl, ReportDraft } from './reportText';

export type SendOutcome = 'sent' | 'saved' | 'cancelled' | 'opened' | 'unavailable';

/** Opens the phone's mail app with recipient, text and photo filled in. The user presses Send. */
export async function sendEmail(draft: ReportDraft, to: string, photoUri: string): Promise<SendOutcome> {
  const subject = buildSubject(draft);
  const body = buildBody(draft);
  if (await MailComposer.isAvailableAsync()) {
    const r = await MailComposer.composeAsync({ recipients: [to], subject, body, attachments: [photoUri] });
    if (r.status === MailComposer.MailComposerStatus.SENT) return 'sent';
    if (r.status === MailComposer.MailComposerStatus.SAVED) return 'saved';
    // Android only reports UNDETERMINED: the mail app took over.
    if (r.status === MailComposer.MailComposerStatus.UNDETERMINED) return 'opened';
    return 'cancelled';
  }
  // No mail account set up in the native composer: fall back to mailto (no attachment possible).
  const url = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  if (await Linking.canOpenURL(url)) {
    await Linking.openURL(url);
    return 'opened';
  }
  return 'unavailable';
}

/** Saves the photo to the gallery so the user can attach it in the web form's upload field. */
export async function savePhotoToLibrary(photoUri: string): Promise<boolean> {
  const perm = await requestPermissionsAsync(true);
  if (!perm.granted) return false;
  await Asset.create(photoUri);
  return true;
}

/**
 * Opens an authority's own online form at the photo position. Forms cannot be filled in
 * from outside, so the report text goes to the clipboard and the photo to the gallery.
 */
export async function openWebForm(draft: ReportDraft, url: string, photoUri: string): Promise<SendOutcome> {
  await Clipboard.setStringAsync(buildShortText(draft));
  await savePhotoToLibrary(photoUri).catch(() => false);
  await WebBrowser.openBrowserAsync(url);
  return 'opened';
}

export async function openSearch(url: string): Promise<SendOutcome> {
  await WebBrowser.openBrowserAsync(url);
  return 'opened';
}

/**
 * Google Maps has no public API to post comments or road reports. We open the exact spot
 * in the Google Maps app (or website) with the report text on the clipboard, so the user
 * can use Maps' own "Suggest an edit" / "Add a review" / "Report a road issue" in one tap.
 */
export async function openInGoogleMaps(draft: ReportDraft): Promise<SendOutcome> {
  const { lat, lng } = draft.facts;
  await Clipboard.setStringAsync(buildShortText(draft));
  // iOS: open the Google Maps app if installed. Android: the https link opens the Maps app via app links.
  const iosApp = `comgooglemaps://?q=${lat},${lng}&center=${lat},${lng}&zoom=19`;
  if (Platform.OS === 'ios' && (await Linking.canOpenURL(iosApp))) {
    await Linking.openURL(iosApp);
    return 'opened';
  }
  await Linking.openURL(googleMapsUrl(lat, lng));
  return 'opened';
}
