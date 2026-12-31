import React from "react";
import styles from "./Skeleton.module.css";

export function SkeletonBox({ width = "100%", height = 14, radius = 10, style }) {
  return (
    <div
      className={styles.skeleton}
      aria-hidden="true"
      style={{
        width,
        height,
        borderRadius: radius,
        flexShrink: 0,
        ...style,
      }}
    />
  );
}

export function SkeletonCircle({ size = 44, style }) {
  return <SkeletonBox width={size} height={size} radius="50%" style={style} />;
}

export function FeedSkeleton({ count = 3 }) {
  return (
    <div className={styles.stack} role="status" aria-label="Loading posts">
      {Array.from({ length: count }).map((_, i) => (
        <div className={styles.card} key={i}>
          <div className={styles.row}>
            <SkeletonCircle size={44} />
            <div className={styles.col}>
              <SkeletonBox width="38%" height={14} />
              <SkeletonBox width="26%" height={11} />
            </div>
          </div>
          <SkeletonBox width="100%" height={180} radius={14} />
          <SkeletonBox width="62%" height={16} />
          <SkeletonBox width="92%" height={12} />
          <SkeletonBox width="78%" height={12} />
          <div className={styles.row} style={{ justifyContent: "space-between", paddingTop: 4 }}>
            <SkeletonBox width={90} height={28} radius={999} />
            <SkeletonBox width={110} height={32} radius={10} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MembersGridSkeleton({ count = 6 }) {
  return (
    <div className={styles.grid} role="status" aria-label="Loading alumni directory">
      {Array.from({ length: count }).map((_, i) => (
        <div className={styles.card} key={i}>
          <div className={styles.row}>
            <SkeletonCircle size={56} />
            <div className={styles.col}>
              <SkeletonBox width="72%" height={15} />
              <SkeletonBox width="52%" height={11} />
              <SkeletonBox width="44%" height={11} />
            </div>
          </div>
          <SkeletonBox width="100%" height={12} />
          <SkeletonBox width="80%" height={12} />
          <div className={styles.row}>
            <SkeletonBox width="48%" height={34} radius={10} />
            <SkeletonBox width="48%" height={34} radius={10} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EventsGridSkeleton({ count = 6 }) {
  return (
    <div className={styles.grid} role="status" aria-label="Loading events">
      {Array.from({ length: count }).map((_, i) => (
        <div className={styles.card} key={i} style={{ padding: 0, overflow: "hidden" }}>
          <SkeletonBox width="100%" height={200} radius={0} />
          <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
            <SkeletonBox width="32%" height={20} radius={999} />
            <SkeletonBox width="82%" height={16} />
            <SkeletonBox width="60%" height={12} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EventDetailSkeleton() {
  return (
    <div className={styles.stack} style={{ maxWidth: 1120, margin: "20px auto", padding: "0 16px" }} role="status" aria-label="Loading event details">
      <SkeletonBox width="100%" height={320} radius={22} />
      <div className={styles.card}>
        <SkeletonBox width="55%" height={24} />
        <SkeletonBox width="90%" height={13} />
        <SkeletonBox width="84%" height={13} />
        <SkeletonBox width="70%" height={13} />
      </div>
    </div>
  );
}

export function GalleryGridSkeleton({ count = 6 }) {
  return (
    <div className={styles.grid} role="status" aria-label="Loading gallery">
      {Array.from({ length: count }).map((_, i) => (
        <div className={styles.card} key={i} style={{ padding: 12 }}>
          <SkeletonBox width="100%" height={190} radius={14} />
          <SkeletonBox width="65%" height={15} />
          <SkeletonBox width="40%" height={11} />
        </div>
      ))}
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div className={styles.profileLayout} role="status" aria-label="Loading profile">
      <div className={styles.card}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <SkeletonCircle size={96} />
          <SkeletonBox width="65%" height={18} />
          <SkeletonBox width="48%" height={12} />
        </div>
        <SkeletonBox width="100%" height={42} radius={12} />
        <SkeletonBox width="100%" height={14} />
        <SkeletonBox width="88%" height={14} />
        <SkeletonBox width="92%" height={14} />
        <div className={styles.row}>
          <SkeletonBox width="50%" height={38} radius={12} />
          <SkeletonBox width="50%" height={38} radius={12} />
        </div>
      </div>
      <FeedSkeleton count={2} />
    </div>
  );
}

export function ListRowsSkeleton({ count = 5 }) {
  return (
    <div className={styles.stack} role="status" aria-label="Loading list">
      {Array.from({ length: count }).map((_, i) => (
        <div className={styles.card} key={i} style={{ padding: 14 }}>
          <div className={styles.row}>
            <SkeletonCircle size={38} />
            <div className={styles.col}>
              <SkeletonBox width="52%" height={13} />
              <SkeletonBox width="78%" height={11} />
            </div>
            <SkeletonBox width={74} height={28} radius={9} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function NotificationsSkeleton({ count = 6 }) {
  return <ListRowsSkeleton count={count} />;
}

export function MessagesListSkeleton({ count = 6 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: 12 }} role="status" aria-label="Loading messages">
      {Array.from({ length: count }).map((_, i) => (
        <div className={styles.row} key={i}>
          <SkeletonCircle size={42} />
          <div className={styles.col}>
            <SkeletonBox width="58%" height={13} />
            <SkeletonBox width="82%" height={11} />
          </div>
        </div>
      ))}
    </div>
  );
}
