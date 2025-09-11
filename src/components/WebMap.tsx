import React, { forwardRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

interface WebMapProps {
  latitude: number;
  longitude: number;
  zoom?: number;
  style?: any;
}

const WebMap = forwardRef<WebView, WebMapProps>(({ 
  latitude, 
  longitude, 
  zoom = 15, 
  style 
}, ref) => {
  // Create HTML for reliable OpenStreetMap with better tile providers
  const mapHtml = `
    <!DOCTYPE html>
    <html>
    <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
        <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
        <style>
            body { 
                margin: 0; 
                padding: 0; 
                height: 100vh; 
                overflow: hidden;
            }
            #map { 
                height: 100%; 
                width: 100%; 
            }
            .leaflet-control-attribution {
                font-size: 8px !important;
            }
            .map-controls {
                position: absolute;
                top: 10px;
                right: 10px;
                z-index: 1000;
                background: white;
                border-radius: 4px;
                padding: 5px;
                box-shadow: 0 2px 4px rgba(0,0,0,0.2);
            }
            .map-controls button {
                display: block;
                width: 100%;
                margin: 2px 0;
                padding: 5px 10px;
                border: none;
                background: #007cbf;
                color: white;
                border-radius: 3px;
                font-size: 12px;
                cursor: pointer;
            }
            .map-controls button:hover {
                background: #005a8b;
            }
            .custom-marker {
                background: #ff0000;
                border: 2px solid white;
                border-radius: 50%;
                width: 20px !important;
                height: 20px !important;
                box-shadow: 0 2px 4px rgba(0,0,0,0.3);
            }
            .location-info {
                position: absolute;
                bottom: 10px;
                left: 10px;
                background: white;
                padding: 8px;
                border-radius: 4px;
                box-shadow: 0 2px 4px rgba(0,0,0,0.2);
                font-size: 12px;
                z-index: 1000;
            }
        </style>
    </head>
    <body>
        <div id="map"></div>
        <div class="map-controls">
            <button onclick="switchToOSM()">🗺️ OpenStreetMap</button>
            <button onclick="switchToCarto()">🏙️ CartoDB</button>
            <button onclick="switchToStamen()">🌍 Stamen</button>
        </div>
        <div class="location-info" id="locationInfo">
            📍 Loading location...
        </div>
        <script>
            // Initialize map
            var map = L.map('map').setView([${latitude}, ${longitude}], ${zoom});
            
            // Define different free tile layers
            var osmTiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors',
                maxZoom: 19
            });
            
            var cartoTiles = L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
                attribution: '© CartoDB',
                maxZoom: 19
            });
            
            var stamenTiles = L.tileLayer('https://stamen-tiles-{s}.a.ssl.fastly.net/terrain/{z}/{x}/{y}{r}.png', {
                attribution: '© Stamen Design',
                maxZoom: 18
            });
            
            // Start with OpenStreetMap tiles
            osmTiles.addTo(map);
            
            // Create a custom icon for current location
            var customIcon = L.divIcon({
                className: 'custom-marker',
                html: '',
                iconSize: [20, 20],
                iconAnchor: [10, 10]
            });
            
            // Add current location marker with custom icon
            var currentLocationMarker = L.marker([${latitude}, ${longitude}], {
                icon: customIcon,
                zIndexOffset: 1000
            }).addTo(map);
            
            currentLocationMarker.bindPopup('<b>📍 Your Location</b><br>Lat: ${latitude.toFixed(6)}<br>Lng: ${longitude.toFixed(6)}<br>Germany');
            
            // Add accuracy circle
            var accuracyCircle = L.circle([${latitude}, ${longitude}], {
                color: '#ff0000',
                fillColor: '#ff0000',
                fillOpacity: 0.1,
                radius: 50,
                weight: 2
            }).addTo(map);
            
            // Update location info
            function updateLocationInfo(lat, lng) {
                document.getElementById('locationInfo').innerHTML = 
                    '📍 Lat: ' + lat.toFixed(6) + '<br>Lng: ' + lng.toFixed(6);
            }
            
            updateLocationInfo(${latitude}, ${longitude});
            
            // Map switching functions
            function switchToOSM() {
                map.removeLayer(cartoTiles);
                map.removeLayer(stamenTiles);
                osmTiles.addTo(map);
            }
            
            function switchToCarto() {
                map.removeLayer(osmTiles);
                map.removeLayer(stamenTiles);
                cartoTiles.addTo(map);
            }
            
            function switchToStamen() {
                map.removeLayer(osmTiles);
                map.removeLayer(cartoTiles);
                stamenTiles.addTo(map);
            }
            
            // Function to update location
            function updateLocation(lat, lng, accuracy) {
                currentLocationMarker.setLatLng([lat, lng]);
                accuracyCircle.setLatLng([lat, lng]);
                if (accuracy) {
                    accuracyCircle.setRadius(accuracy);
                }
                map.setView([lat, lng]);
                updateLocationInfo(lat, lng);
            }
            
            // Expose functions to React Native
            window.updateLocation = updateLocation;
            window.switchToOSM = switchToOSM;
            window.switchToCarto = switchToCarto;
            window.switchToStamen = switchToStamen;
            
                         // Add German cities with better markers
             var berlinMarker = L.marker([52.5200, 13.4050]).addTo(map);
             berlinMarker.bindPopup('<b>🏛️ Berlin</b><br>Capital of Germany<br>Population: 3.7M');
             
             var munichMarker = L.marker([48.1351, 11.5820]).addTo(map);
             munichMarker.bindPopup('<b>🍺 Munich</b><br>Bavaria, Germany<br>Home of Oktoberfest');
             
             var hamburgMarker = L.marker([53.5511, 9.9937]).addTo(map);
             hamburgMarker.bindPopup('<b>⚓ Hamburg</b><br>Port City, Germany<br>Major shipping hub');
             
             var cologneMarker = L.marker([50.9375, 6.9603]).addTo(map);
             cologneMarker.bindPopup('<b>⛪ Cologne</b><br>North Rhine-Westphalia<br>Famous Cathedral');
             
             var frankfurtMarker = L.marker([50.1109, 8.6821]).addTo(map);
             frankfurtMarker.bindPopup('<b>🏦 Frankfurt</b><br>Financial Capital<br>Banking center');
             
             var dortmundMarker = L.marker([51.5136, 7.4653]).addTo(map);
             dortmundMarker.bindPopup('<b>🏟️ Dortmund</b><br>North Rhine-Westphalia<br>Home of BVB Dortmund<br>Industrial City');
             
             var dortmundKleyMarker = L.marker([51.5150, 7.4700]).addTo(map);
             dortmundKleyMarker.bindPopup('<b>🏠 Dortmund-Kley</b><br>Echeloh 66, 44149<br>Your Current Location<br>Dortmund, Germany');
            
            // Add zoom controls
            L.control.zoom({
                position: 'bottomright'
            }).addTo(map);
            
            // Add scale control
            L.control.scale({
                position: 'bottomleft'
            }).addTo(map);
        </script>
    </body>
    </html>
  `;

  return (
    <View style={[styles.container, style]}>
      <WebView
        ref={ref}
        source={{ html: mapHtml }}
        style={styles.webview}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        startInLoadingState={true}
        scalesPageToFit={true}
        bounces={false}
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    borderRadius: 10,
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
  },
});

export default WebMap;
