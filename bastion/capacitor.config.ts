import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dernierbastion.jeu',
  appName: 'Dernier Bastion',
  webDir: 'dist',
  backgroundColor: '#072532',
  server: { androidScheme: 'https' },
  android: {
    // Le plein ecran est gere dans MainActivity : la WebView ne doit pas
    // ajouter ses propres marges par-dessus.
    adjustMarginsForEdgeToEdge: 'disable',
  },
  plugins: {
    // Petite icone blanche de la barre d'etat (res/drawable/ic_stat_bastion.xml).
    LocalNotifications: { smallIcon: 'ic_stat_bastion', iconColor: '#F2B33D' },
  },
};

export default config;
