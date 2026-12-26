"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { apiRequest } from "@/lib/api-client";

export function NotificationBell() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let active = true;
    apiRequest<{ unreadCount: number }>("/api/notifications")
      .then((data) => {
        if (active) setCount(data.unreadCount);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <Link
      href="/dashboard/notifications"
      aria-label={`Notifications${count > 0 ? ` (${count} non lues)` : ""}`}
      className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-ivory/10 bg-ivory/[0.04] text-ivory/70 transition-colors hover:border-gold/35 hover:text-gold-300"
    >
      <Bell className="h-4 w-4" aria-hidden="true" />
      {count > 0 ? (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-night-deep">
          {count > 9 ? "9+" : count}
        </span>
      ) : null}
    </Link>
  );
}
