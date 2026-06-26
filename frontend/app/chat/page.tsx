"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, getToken } from "@/lib/api";

interface Message {
  role: "user" | "assistant";
  text: string;
}

export default function ChatPage() {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", text: "Hello! I'm your Addis Ababa transit assistant. Ask me about routes, buses, taxis, or travel times." },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!getToken()) router.push("/login");
  }, [router]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const question = input.trim();
    setInput("");
    setMessages((m) => [...m, { role: "user", text: question }]);
    setLoading(true);
    try {
      const { reply } = await api.chat(question, 9.032, 38.747);
      setMessages((m) => [...m, { role: "assistant", text: reply }]);
    } catch (err) {
      setMessages((m) => [...m, { role: "assistant", text: err instanceof Error ? err.message : "Sorry, something went wrong." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">AI Transit Assistant</h1>
      <p className="text-slate-500 text-sm">Powered by Google Gemini · Addis Ababa</p>

      <div className="card mt-4 flex h-[60vh] flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto pr-2">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${
                m.role === "user" ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-800"
              }`}>
                {m.text}
              </div>
            </div>
          ))}
          {loading && <p className="text-sm text-slate-400">Thinking...</p>}
          <div ref={bottomRef} />
        </div>
        <form onSubmit={send} className="mt-4 flex gap-2 border-t pt-4">
          <input
            className="input flex-1"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. Fastest way from Bole to Merkato?"
          />
          <button type="submit" className="btn-primary" disabled={loading}>Send</button>
        </form>
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Not signed in? <Link href="/login" className="text-brand-600">Login</Link> to use AI chat.
      </p>
    </div>
  );
}
