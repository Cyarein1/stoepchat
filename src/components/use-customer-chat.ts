"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { forgetChat, nextCheck, recallChat, rememberChat } from "@/lib/chat/saved-chat";
import type { ChatHistory, ChatResponse } from "@/lib/validation/chat";

export type Message = ChatHistory["messages"][number];

const CONNECTION_ERROR = "We lost the connection. Please try again.";

const post = (path: string, body: object) =>
  fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** Everything the customer's chat remembers and sends. The component only draws it. */
export function useCustomerChat(slug: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [token, setToken] = useState<string>();
  const [needsContact, setNeedsContact] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  const [failed, setFailed] = useState<{ question: string; error: string }>();
  const [isBusy, setIsBusy] = useState(false);
  const [loading, setLoading] = useState<"idle" | "loading" | "failed">("idle");
  // Goes up when the customer does something, so an older copy that is still
  // on its way from the server cannot overwrite it.
  const changes = useRef(0);

  const startAgain = useCallback(() => {
    changes.current++;
    forgetChat(slug);
    setMessages([]);
    setToken(undefined);
    setNeedsContact(false);
    setIsWaiting(false);
    setFailed(undefined);
    setLoading("idle");
  }, [slug]);

  /** Fetches the chat as it is now. Returns false when that did not work. */
  const load = useCallback(async (from: string): Promise<boolean> => {
    const started = changes.current;
    try {
      const response = await post("/api/chat/messages", { slug, token: from });
      if (started !== changes.current) return true;
      if (response.status === 404) {
        startAgain(); // The business deleted it.
        return true;
      }
      if (!response.ok) return false;
      const history = (await response.json()) as ChatHistory;
      if (started !== changes.current) return true;
      // The same list again would scroll the page down each time we look.
      setMessages((all) => (JSON.stringify(all) === JSON.stringify(history.messages) ? all : history.messages));
      setNeedsContact(history.needsContact);
      setIsWaiting(history.isWaiting);
      return true;
    } catch {
      return false;
    }
  }, [slug, startAgain]);

  const restore = useCallback(async () => {
    const saved = recallChat(slug);
    if (!saved) return;
    setToken(saved);
    setLoading("loading");
    setLoading((await load(saved)) ? "idle" : "failed");
  }, [slug, load]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- The server cannot know what this tab remembers.
    void restore();
  }, [restore]);

  // Looks for the team's reply, but only while somebody can see the chat.
  useEffect(() => {
    if (!isWaiting || isBusy || !token) return;
    const since = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isOpen = true;
    async function check() {
      clearTimeout(timer);
      if (!document.hidden) await load(token!);
      const wait = nextCheck(Date.now() - since);
      clearTimeout(timer);
      if (isOpen && wait !== null) timer = setTimeout(check, wait);
    }
    const onReturn = () => void (document.hidden || check());
    timer = setTimeout(check, nextCheck(0)!);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      isOpen = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [isWaiting, isBusy, token, load]);

  async function send(question: string) {
    changes.current++;
    setIsBusy(true);
    setFailed(undefined);
    try {
      const response = await post("/api/chat", { slug, token, question });
      const body = await response.json();
      if (!response.ok) return setFailed({ question, error: body.error ?? CONNECTION_ERROR });
      show(body as ChatResponse);
    } catch {
      setFailed({ question, error: CONNECTION_ERROR });
    } finally {
      setIsBusy(false);
    }
  }

  function show(reply: ChatResponse) {
    setToken(reply.token);
    rememberChat(slug, reply.token);
    const sourceTitles = reply.kind === "answer" ? reply.sourceTitles : [];
    setMessages((all) => [...all, { from: "bot", text: reply.text, sourceTitles }]);
    if (reply.kind !== "handover") return;
    setNeedsContact(reply.needsContact);
    setIsWaiting(!reply.needsContact);
  }

  function ask(question: string) {
    setMessages((all) => [...all, { from: "customer", text: question, sourceTitles: [] }]);
    void send(question);
  }

  function contactSaved() {
    changes.current++;
    setNeedsContact(false);
    setIsWaiting(true);
  }

  return {
    messages, token, needsContact, isWaiting, failed, isBusy, loading,
    ask, sendAgain: send, contactSaved, restore, startAgain,
  };
}
