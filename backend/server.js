import express from "express";
import cors from "cors";
import fs from "fs";
import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const DB_PATH = "./db.json";

/* ---------- INIT DB ---------- */
if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(
        DB_PATH,
        JSON.stringify({
            emails: [
                { text: "Client asked for project update" },
                { text: "Meeting request for tomorrow" }
            ],
            tasks: [],
            events: []
        }, null, 2)
    );
}

const readDB = () => JSON.parse(fs.readFileSync(DB_PATH));
const writeDB = (data) => fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));

/* ---------- LLM ---------- */
const callLLM = async (input) => {
    const prompt = `
You are an AI Digital Worker.

Convert user request into STRICT JSON:

{
  "steps": [
    {"tool": "email", "action": "read"},
    {"tool": "task", "action": "create", "data": "task text"},
    {"tool": "calendar", "action": "create", "data": "meeting details"}
  ]
}

ONLY return JSON.

User: ${input}
`;

    const res = await axios.post(
        "https://api.openai.com/v1/chat/completions",
        {
            model: "gpt-4o-mini",
            messages: [{ role: "user", content: prompt }]
        },
        {
            headers: {
                Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
            }
        }
    );

    return res.data.choices[0].message.content;
};

/* ---------- TOOLS ---------- */
const emailTool = (step) => {
    const db = readDB();

    if (step.action === "read") return db.emails;

    if (step.action === "send") {
        db.emails.push({ text: step.data });
        writeDB(db);
        return "Email sent";
    }
};

const taskTool = (step) => {
    const db = readDB();

    if (step.action === "create") {
        const task = { id: Date.now(), text: step.data };
        db.tasks.push(task);
        writeDB(db);
        return task;
    }

    return db.tasks;
};

const calendarTool = (step) => {
    const db = readDB();

    if (step.action === "create") {
        const event = { id: Date.now(), text: step.data };
        db.events.push(event);
        writeDB(db);
        return event;
    }

    return db.events;
};

/* ---------- AGENT ---------- */
app.post("/execute", async (req, res) => {
    try {
        const { input } = req.body;

        const llmRaw = await callLLM(input);

        let parsed;
        try {
            parsed = JSON.parse(llmRaw);
        } catch {
            return res.json({ error: "Bad LLM output", raw: llmRaw });
        }

        const results = [];

        for (let step of parsed.steps) {
            let result;

            if (step.tool === "email") result = emailTool(step);
            if (step.tool === "task") result = taskTool(step);
            if (step.tool === "calendar") result = calendarTool(step);

            results.push({ step, result });
        }

        res.json({ steps: parsed.steps, results });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get("/", (_, res) => res.send("AI Worker Running"));

app.listen(5000, () => console.log("Server running on 5000"));