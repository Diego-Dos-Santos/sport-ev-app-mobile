# Sport EV – Mobile (proyecto independiente)

App Expo. **Proyecto autocontenido**: no depende del monorepo.

- **Shared**: `shared/lib`, `shared/types`, `shared/ui` (aliases `@sport-ev/*`)

```bash
npm install
cp .env.example .env   # y configura API_URL, etc.
npm start
```

No se despliega en Vercel; usar EAS Build / Expo con la carpeta `mobile/` como raíz.
# sport-ev-app-mobile
