import { StyleSheet, View } from 'react-native';
import { Marker } from 'react-native-maps';

import { ThemedText } from '@/components/themed-text';
import { GEOMETRY_COLORS } from '@/constants/geometry';
import { ClusterMarkerData } from '@/services/mapService';

interface ClusterMarkerProps {
  cluster: ClusterMarkerData;
  onPress: (_cluster: ClusterMarkerData) => void;
}

/** Several point features in one map cell, collapsed into a counted bubble. */
export function ClusterMarker({ cluster, onPress }: ClusterMarkerProps) {
  return (
    <Marker
      coordinate={{ latitude: cluster.latitude, longitude: cluster.longitude }}
      onPress={() => onPress(cluster)}
      anchor={{ x: 0.5, y: 0.5 }}
      title={`${cluster.count} features`}
      tracksViewChanges={false}
    >
      <View style={styles.bubble}>
        <ThemedText type="smallBold" style={styles.count}>
          {cluster.count}
        </ThemedText>
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  bubble: {
    minWidth: 36,
    height: 36,
    paddingHorizontal: 6,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: '#ffffff',
    backgroundColor: GEOMETRY_COLORS.point,
    justifyContent: 'center',
    alignItems: 'center',
  },
  count: {
    color: '#ffffff',
  },
});
