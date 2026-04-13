import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { migrate } from "drizzle-orm/libsql/migrator";
import { createDb } from "./db/client.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { TaskRepository } from "./repositories/TaskRepository.js";
import { createLlmRouter } from "./routes/llmRouter.js";
import { createTasksRouter } from "./routes/tasksRouter.js";
import { LlmService } from "./services/llmService.js";
import { TaskService } from "./services/TaskService.js";

dotenv.config();

const databasePath =
  process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "tasks.db");

fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const db = createDb(databasePath);

const migrationsFolder = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "db",
  "migrations",
);

await migrate(db, { migrationsFolder });

const taskRepository = new TaskRepository(db);
const taskService = new TaskService(taskRepository);
const llmService = new LlmService(taskRepository);

const app = express();
const port = Number(process.env.PORT ?? 3001);
const corsOrigin = process.env.CORS_ORIGIN ?? "http://localhost:5173";

app.use(cors({ origin: corsOrigin }));
app.use(express.json());
app.use("/api/v1/tasks", createTasksRouter(taskService));
app.use("/api/v1/llm", createLlmRouter(llmService));
app.use(errorHandler);

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
