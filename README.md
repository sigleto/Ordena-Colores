# Ordena Colores

Juego móvil de clasificación de líquidos construido con Expo, React Native y TypeScript.

## Ejecutar

```powershell
cd C:\OrdenaColores
npm install
npm start
```

Para Android local:

```powershell
npm run android
```

## Validación

```powershell
npm run validate
npx expo-doctor
npx expo export --platform web
```

El motor lógico, el solucionador y el generador están en `src/domain/`. La persistencia usa AsyncStorage y la configuración publicitaria está centralizada en `src/ads/config.ts`.

AdMob está desactivado hasta que se proporcionen identificadores reales. No se debe publicar con el archivo publicitario vacío.

No se ejecutan builds EAS, APK ni AAB sin autorización expresa.
