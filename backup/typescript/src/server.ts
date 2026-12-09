import { createApp } from "./api.js";

const port = Number(process.env.PORT ?? 3000);
const { app } = createApp(process.env.DATABASE_PATH ?? "meeting-rooms.sqlite");

app.listen(port, () => {
  console.log(`Meeting room API listening on http://localhost:${port}`);
});
