import { useState } from "react";
import axios from "axios";

const API = "https://YOUR_BACKEND_URL/execute";

export default function App() {
    const [input, setInput] = useState("");
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(false);

    const run = async () => {
        setLoading(true);
        const res = await axios.post(API, { input });
        setLogs(res.data.results || []);
        setLoading(false);
    };

    return (
        <div style={{ padding: 30 }}>
            <h1>🤖 AI Digital Worker</h1>

            <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Give task..."
            />
            <button onClick={run}>Run</button>

            {loading && <p>⚡ AI Working...</p>}

            {logs.map((l, i) => (
                <div key={i}>
                    <b>{l.step.tool}</b> → {l.step.action}
                    <pre>{JSON.stringify(l.result, null, 2)}</pre>
                </div>
            ))}
        </div>
    );
}