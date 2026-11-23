import postgres from "postgres";

let connection: ReturnType<typeof postgres> | undefined;

export function getDatabase() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Missing DATABASE_URL. Link the application to its Neon development branch.");
  if (!connection) connection = postgres(url, { max: 4, idle_timeout: 20, connect_timeout: 10 });
  return connection;
}
