"use client";

import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";
import ModalDialog from "./ModalDialog";

type Announcement = {
  id: string;
  title: string;
  body: string;
  created_at: string;
};

type AnnouncementBannerProps = {
  userId: string | null;
};

export default function AnnouncementBanner({ userId }: AnnouncementBannerProps) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let active = true;

    const loadAnnouncements = async () => {
      setIsLoading(true);

      try {
        const [{ data: activeAnnouncements, error: announcementsError }, { data: views, error: viewsError }] =
          await Promise.all([
            supabase
              .from("announcements")
              .select("id, title, body, created_at")
              .eq("is_active", true)
              .order("created_at", { ascending: false }),
            supabase
              .from("announcement_views")
              .select("announcement_id")
              .eq("user_id", userId),
          ]);

        if (!active) return;
        if (announcementsError || viewsError) {
          console.error("Failed to load announcements", announcementsError || viewsError);
          return;
        }

        const viewedIds = new Set((views ?? []).map((view) => view.announcement_id));
        setAnnouncements((activeAnnouncements ?? []).filter((announcement) => !viewedIds.has(announcement.id)));
      } catch (error) {
        if (active) console.error("Failed to load announcements", error);
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void loadAnnouncements();
    return () => {
      active = false;
    };
  }, [userId]);

  const dismissAnnouncement = async (announcementId: string) => {
    if (!userId) return;

    setAnnouncements((current) => current.filter((announcement) => announcement.id !== announcementId));

    const { error } = await supabase.from("announcement_views").insert({
      user_id: userId,
      announcement_id: announcementId,
    });

    if (error) {
      console.error("Failed to dismiss announcement", error);
    }
  };

  if (isLoading || announcements.length === 0) return null;

  const announcement = announcements[0];

  return (
    <ModalDialog
      className="announcement-backdrop"
      labelledBy="announcement-title"
      onClose={() => dismissAnnouncement(announcement.id)}
    >
      <section
        className="announcement-panel"
      >
        <div className="announcement-kicker">FROGSY UPDATE</div>
        <h2 id="announcement-title">{announcement.title}</h2>
        <p className="announcement-body">{announcement.body}</p>
        <div className="announcement-footer">
          <span className="announcement-count">
            {announcements.length > 1 ? `${announcements.length} updates waiting` : "New update"}
          </span>
          <button
            type="button"
            className="btn-primary announcement-dismiss"
            onClick={() => dismissAnnouncement(announcement.id)}
          >
            Got it
          </button>
        </div>
      </section>
    </ModalDialog>
  );
}