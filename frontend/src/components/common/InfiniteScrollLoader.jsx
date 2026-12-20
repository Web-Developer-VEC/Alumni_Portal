import React from "react";
import { Loader2 } from "lucide-react";
import styles from "./InfiniteScrollLoader.module.css";

const InfiniteScrollLoader = React.forwardRef(
    ({ loading = false, label = "Loading more..." }, ref) => (
        <div ref={ref} className={styles.loaderSentinel} aria-live="polite">
            {loading && (
                <>
                    <Loader2 size={18} className={styles.spinner} aria-hidden="true" />
                    <span>{label}</span>
                </>
            )}
        </div>
    )
);

InfiniteScrollLoader.displayName = "InfiniteScrollLoader";

export default InfiniteScrollLoader;
