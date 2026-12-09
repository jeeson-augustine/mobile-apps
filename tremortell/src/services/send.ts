import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { Linking, Platform, Share } from 'react-native';

/**
 * No agency offers an API for felt reports, so the report goes through their own form:
 * the text is copied to the clipboard and the form opens in an in-app browser.
 */
export async function openAgencyForm(url: string, reportText: string): Promise<void> {
  await Clipboard.setStringAsync(reportText);
  await WebBrowser.openBrowserAsync(url);
}

/** Opens the phone's dialer with the number filled in. The user confirms the call. */
export async function callNumber(number: string): Promise<boolean> {
  const url = `tel:${number.replace(/[^0-9+*#]/g, '')}`;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

/** Share sheet with the report text (messages, mail, WhatsApp, …). */
export async function shareText(message: string): Promise<void> {
  await Share.share({ message });
}

/** Share sheet with the voice message file. */
export async function shareVoice(uri: string): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(uri, {
    mimeType: 'audio/mp4',
    UTI: 'public.mpeg-4-audio',
    dialogTitle: 'Send voice message',
  });
  return true;
}

/** Opens the SMS app with the text filled in (no recipient chosen yet). */
export async function smsText(body: string): Promise<boolean> {
  const sep = Platform.OS === 'ios' ? '&' : '?';
  try {
    await Linking.openURL(`sms:${sep}body=${encodeURIComponent(body)}`);
    return true;
  } catch {
    return false;
  }
}

export async function openLink(url: string): Promise<void> {
  await WebBrowser.openBrowserAsync(url);
}
