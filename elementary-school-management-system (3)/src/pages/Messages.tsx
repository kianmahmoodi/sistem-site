import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ROLE_LABELS, toJalaliDateTime } from "@/lib/format";
import { Button, Card, Empty, Field, Input, Select, Skeleton, Textarea, useToast } from "@/components/ui";

export function Messages() {
  const { user } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<"inbox" | "sent">("inbox");
  const [inbox, setInbox] = useState<any[]>([]);
  const [sent, setSent] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ receiver_id: "", subject: "", body: "" });
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [messages, people] = await Promise.all([api<any>("/messages"), api<any>("/contacts")]);
      setInbox(messages.inbox);
      setSent(messages.sent);
      setContacts(people.items);
    } catch (error) {
      toast.push((error as Error).message, "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const send = async () => {
    setSending(true);
    try {
      await api("/messages", { method: "POST", body: form });
      toast.push("پیام ارسال شد.");
      setForm({ receiver_id: "", subject: "", body: "" });
      load();
    } catch (error) {
      toast.push((error as Error).message, "error");
    } finally {
      setSending(false);
    }
  };

  const openMessage = async (message: any) => {
    if (message.is_read) return;
    await api(`/messages/${message.id}/read`, { method: "POST" }).catch(() => {});
    setInbox((current) => current.map((item) => (item.id === message.id ? { ...item, is_read: true } : item)));
  };

  const rows = tab === "inbox" ? inbox : sent;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">پیام‌ها</h1>
        <p className="text-xs text-muted">ارتباط با کاربران همین مدرسه</p>
      </div>

      <Card className="p-4">
        <h2 className="text-sm font-semibold">ارسال پیام</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Field label="گیرنده">
            <Select value={form.receiver_id} onChange={(event) => setForm({ ...form, receiver_id: event.target.value })} className="w-full">
              <option value="">انتخاب کنید</option>
              {contacts.map((contact) => (
                <option key={contact.id} value={contact.id}>
                  {contact.full_name} ({ROLE_LABELS[contact.role] || contact.role})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="موضوع">
            <Input value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="متن پیام">
              <Textarea value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} />
            </Field>
          </div>
        </div>
        <Button className="mt-3" onClick={send} disabled={sending || !form.receiver_id || !form.body}>
          {sending ? "در حال ارسال..." : "ارسال"}
        </Button>
      </Card>

      <Card>
        <div className="flex gap-2 border-b border-line p-3 dark:border-slate-800">
          {(["inbox", "sent"] as const).map((key) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`rounded-lg px-3 py-1.5 text-xs ${tab === key ? "bg-brand text-white" : "bg-slate-100 text-muted dark:bg-slate-800"}`}
            >
              {key === "inbox" ? "دریافتی" : "ارسال‌شده"}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-2 p-4">{[0, 1, 2].map((index) => <Skeleton key={index} className="h-12 w-full" />)}</div>
        ) : (tab === "inbox" ? inbox : sent).length === 0 ? (
          <Empty title="پیامی وجود ندارد." />
        ) : (
          <div className="divide-y divide-line dark:divide-slate-800">
            {rows.map((message) => (
              <button
                key={message.id}
                onClick={() => openMessage(message)}
                className={`block w-full px-4 py-3 text-right ${message.is_read ? "" : "bg-blue-50/50 dark:bg-blue-950/30"}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{message.subject || "(بدون موضوع)"}</span>
                  <span className="text-[10px] text-muted">{toJalaliDateTime(message.created_at)}</span>
                </div>
                <p className="mt-1 text-[11px] text-muted">
                  {tab === "inbox" ? message.sender_name : message.receiver_name}
                </p>
                <p className="mt-1 line-clamp-2 text-xs leading-6">{message.body}</p>
              </button>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
