import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import { StyleSheet, View } from 'react-native';

/** Small map with a draggable pin, so the user can correct a drifting GPS fix. */
export function SpotMap({ lat, lng, onMove }: { lat: number; lng: number; onMove: (lat: number, lng: number) => void }) {
  return (
    <View style={styles.wrap}>
      <MapView
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_DEFAULT}
        initialRegion={{ latitude: lat, longitude: lng, latitudeDelta: 0.002, longitudeDelta: 0.002 }}
        showsUserLocation
        toolbarEnabled={false}
      >
        <Marker
          coordinate={{ latitude: lat, longitude: lng }}
          draggable
          onDragEnd={(e) => onMove(e.nativeEvent.coordinate.latitude, e.nativeEvent.coordinate.longitude)}
          title="Damage here"
          description="Hold and drag to adjust"
        />
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: 210, borderRadius: 14, overflow: 'hidden', marginTop: 10 },
});
