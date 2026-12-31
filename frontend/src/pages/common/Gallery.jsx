import { confirmAction } from "../../components/common/PortalConfirm";
import { GalleryGridSkeleton } from "../../components/common/Skeleton";
import InfiniteScrollLoader from "../../components/common/InfiniteScrollLoader";
import { resolveMediaUrl } from "../../utils/mediaUrl";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
    X,
    ChevronLeft,
    ChevronRight,
    Images,
    Pencil,
    Trash2,
    Plus,
    Check,
} from "lucide-react";
import { useLocation } from "react-router-dom";
import { toast } from "react-toastify";
import {
    getGalleries,
    getGalleryByIdApi,
    createGalleryApi,
    addGalleryImagesApi,
    deleteGalleriesApi,
    deleteGalleryImagesApi,
} from "../../api/gallery";
import styles from "./Gallery.module.css";

// =========================================================
// DUMMY GALLERY DATA
// ---------------------------------------------------------
// This page is completely frontend-only for now.
// No create/delete/insert API is used.
// =========================================================

const DUMMY_ALBUMS = [
    {
        id: "dummy-riddhi-25",
        title: "Riddhi 25",
        photos: [
            {
                id: "riddhi-1",
                url: "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=85",
            },
            {
                id: "riddhi-2",
                url: "https://images.unsplash.com/photo-1507504031003-b417219a0fde?auto=format&fit=crop&w=1200&q=85",
            },
            {
                id: "riddhi-3",
                url: "https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=1200&q=85",
            },
            {
                id: "riddhi-4",
                url: "https://images.unsplash.com/photo-1505236858219-8359eb29e329?auto=format&fit=crop&w=1200&q=85",
            },
        ],
    },
    {
        id: "dummy-college-day-25",
        title: "Namma VEC College Day 25",
        photos: [
            {
                id: "college-day-1",
                url: "https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=1200&q=85",
            },
            {
                id: "college-day-2",
                url: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=85",
            },
            {
                id: "college-day-3",
                url: "https://images.unsplash.com/photo-1524368535928-5b5e00ddc76b?auto=format&fit=crop&w=1200&q=85",
            },
            {
                id: "college-day-4",
                url: "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1200&q=85",
            },
        ],
    },
    {
        id: "dummy-hira-2025",
        title: "Hira 2025",
        photos: [
            {
                id: "hira-1",
                url: "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=85",
            },
            {
                id: "hira-2",
                url: "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1200&q=85",
            },
            {
                id: "hira-3",
                url: "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1200&q=85",
            },
            {
                id: "hira-4",
                url: "https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?auto=format&fit=crop&w=1200&q=85",
            },
        ],
    },
    {
        id: "dummy-grad-2023",
        title: "Grad 2023",
        photos: [
            {
                id: "grad-1",
                url: "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=85",
            },
            {
                id: "grad-2",
                url: "https://images.unsplash.com/photo-1523580846011-d3a5bc25702b?auto=format&fit=crop&w=1200&q=85",
            },
            {
                id: "grad-3",
                url: "https://images.unsplash.com/photo-1627556704302-624286467c65?auto=format&fit=crop&w=1200&q=85",
            },
            {
                id: "grad-4",
                url: "https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1200&q=85",
            },
        ],
    },
    {
        id: "dummy-destiny-28",
        title: "Destiny 28",
        photos: [
            {
                id: "destiny-1",
                url: "https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=1200&q=85",
            },
            {
                id: "destiny-2",
                url: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=1200&q=85",
            },
            {
                id: "destiny-3",
                url: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=85",
            },
            {
                id: "destiny-4",
                url: "https://images.unsplash.com/photo-1527529482837-4698179dc6ce?auto=format&fit=crop&w=1200&q=85",
            },
        ],
    },
];

const addCover = (album) => ({
    ...album,
    cover: album.photos[0]?.url || "",
});

const mapGalleryToAlbum = (gallery) => {
    const photos = (gallery.images || []).map((img) => ({
        id: img._id,
        url: resolveMediaUrl(img.imageUrl),
    }));
    return {
        id: gallery._id,
        title: gallery.caption || "Untitled Gallery",
        cover: photos[0]?.url || "",
        photos,
    };
};

const ALBUMS_PER_PAGE = 9;

const Gallery = () => {
    const location = useLocation();

    const isAdmin = location.pathname.startsWith("/admin");

    const [albums, setAlbums] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const loadMoreRef = useRef(null);

    const [selectedAlbumId, setSelectedAlbumId] = useState(null);
    const [photoIndex, setPhotoIndex] = useState(null);

    const [isEditMode, setIsEditMode] = useState(false);
    const [selectedPhotos, setSelectedPhotos] = useState({});

    const [showAddGallery, setShowAddGallery] = useState(false);
    const [newGalleryTitle, setNewGalleryTitle] = useState("");
    const [newGalleryImages, setNewGalleryImages] = useState([]);


    const selectedAlbum = albums.find(
        (album) => album.id === selectedAlbumId
    );

    useEffect(() => {
        let mounted = true;
        const loadGalleries = async () => {
            try {
                setLoading(true);
                const res = await getGalleries({ page: 1, limit: ALBUMS_PER_PAGE });
                if (!mounted) return;
                const mapped = (res.galleries || []).map(mapGalleryToAlbum);
                setAlbums(mapped);
                setPage(1);
                setHasMore(Boolean(res?.hasMore));
            } catch (err) {
                console.error("Failed to load galleries:", err);
                toast.error("Failed to load gallery albums.");
            } finally {
                if (mounted) setLoading(false);
            }
        };
        loadGalleries();
        return () => {
            mounted = false;
        };
    }, []);

    const loadMoreAlbums = useCallback(async () => {
        if (loading || loadingMore || !hasMore) return;
        setLoadingMore(true);
        try {
            const nextPage = page + 1;
            const res = await getGalleries({ page: nextPage, limit: ALBUMS_PER_PAGE });
            const mapped = (res.galleries || []).map(mapGalleryToAlbum);
            if (mapped.length > 0) {
                setAlbums((prev) => {
                    const seen = new Set(prev.map((a) => String(a.id)));
                    const unique = mapped.filter((a) => !seen.has(String(a.id)));
                    return unique.length > 0 ? [...prev, ...unique] : prev;
                });
            }
            setPage(nextPage);
            setHasMore(Boolean(res?.hasMore));
        } catch (err) {
            console.error("Failed to load more galleries:", err);
        } finally {
            setLoadingMore(false);
        }
    }, [loading, loadingMore, hasMore, page]);

    useEffect(() => {
        const el = loadMoreRef.current;
        if (!el || loading || !hasMore) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    loadMoreAlbums();
                }
            },
            { rootMargin: "240px" }
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, [loading, hasMore, loadMoreAlbums]);

    useEffect(() => {
        const onKey = (e) => {
            if (e.key !== "Escape") return;
            if (photoIndex !== null) setPhotoIndex(null);
            else if (selectedAlbumId) setSelectedAlbumId(null);
            else if (showAddGallery) setShowAddGallery(false);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [photoIndex, selectedAlbumId, showAddGallery]);

    useEffect(() => {
        if (!albums.length) return;
        const params = new URLSearchParams(location.search);
        const albumIdParam = params.get("albumId");
        const imageIdParam = params.get("imageId");
        const searchParam = (params.get("search") || "").trim().toLowerCase();

        if (albumIdParam) {
            const matchById = albums.find((a) => String(a.id) === String(albumIdParam));
            if (matchById) {
                setSelectedAlbumId(matchById.id);
                if (imageIdParam && Array.isArray(matchById.photos)) {
                    const imgIdx = matchById.photos.findIndex(
                        (p) => String(p.id) === String(imageIdParam)
                    );
                    setPhotoIndex(imgIdx >= 0 ? imgIdx : null);
                } else {
                    setPhotoIndex(null);
                }
                return;
            }
            let active = true;
            getGalleryByIdApi(albumIdParam)
                .then((res) => {
                    if (!active || !res?.gallery) return;
                    const mappedAlbum = mapGalleryToAlbum(res.gallery);
                    setAlbums((prev) =>
                        prev.some((a) => String(a.id) === String(mappedAlbum.id))
                            ? prev
                            : [mappedAlbum, ...prev]
                    );
                    setSelectedAlbumId(mappedAlbum.id);
                    if (imageIdParam && Array.isArray(mappedAlbum.photos)) {
                        const imgIdx = mappedAlbum.photos.findIndex(
                            (p) => String(p.id) === String(imageIdParam)
                        );
                        setPhotoIndex(imgIdx >= 0 ? imgIdx : null);
                    } else {
                        setPhotoIndex(null);
                    }
                })
                .catch(() => {});
            return () => {
                active = false;
            };
        }

        if (searchParam) {
            const matchByTitle = albums.find((a) =>
                String(a.title || "").toLowerCase().includes(searchParam)
            );
            if (matchByTitle) {
                setSelectedAlbumId(matchByTitle.id);
                setPhotoIndex(null);
            }
        }
    }, [albums, location.search]);

    // If the user leaves /admin, editing is automatically disabled.
    useEffect(() => {
        if (!isAdmin) {
            setIsEditMode(false);
            setSelectedPhotos({});
        }
    }, [isAdmin]);

    // =========================================================
    // ALBUM / PHOTO VIEWER
    // =========================================================

    const openAlbum = (albumId) => {
        setSelectedAlbumId(albumId);
        setPhotoIndex(null);
    };

    const closeAlbum = () => {
        setSelectedAlbumId(null);
        setPhotoIndex(null);
    };

    const closePhoto = () => {
        setPhotoIndex(null);
    };

    const showPrev = (event) => {
        event.stopPropagation();

        if (!selectedAlbum) return;

        const total = selectedAlbum.photos.length;

        if (total === 0) return;

        setPhotoIndex((index) => (index - 1 + total) % total);
    };

    const showNext = (event) => {
        event.stopPropagation();

        if (!selectedAlbum) return;

        const total = selectedAlbum.photos.length;

        if (total === 0) return;

        setPhotoIndex((index) => (index + 1) % total);
    };

    // =========================================================
    // EDIT MODE
    // =========================================================

    const toggleEditMode = () => {
        if (!isAdmin) return;

        setIsEditMode((current) => !current);
        setSelectedPhotos({});
    };

    // =========================================================
    // IMAGE SELECTION
    // =========================================================

    const togglePhotoSelection = (albumId, photoId) => {
        if (!isAdmin || !isEditMode) return;

        setSelectedPhotos((current) => {
            const currentSelection = current[albumId] || [];
            const exists = currentSelection.includes(photoId);

            return {
                ...current,
                [albumId]: exists
                    ? currentSelection.filter((id) => id !== photoId)
                    : [...currentSelection, photoId],
            };
        });
    };

    // =========================================================
    // DUMMY DELETE GALLERY
    // =========================================================

    const deleteGallery = async (album) => {
        if (!isAdmin || !isEditMode) return;

        const confirmed = await confirmAction(
            `Delete "${album.title}" from the gallery?`
        );

        if (!confirmed) return;

        try {
            await deleteGalleriesApi([album.id]);
            setAlbums((current) =>
                current.filter((item) => item.id !== album.id)
            );

            setSelectedPhotos((current) => {
                const next = { ...current };
                delete next[album.id];
                return next;
            });

            if (selectedAlbumId === album.id) {
                closeAlbum();
            }
            toast.success("Gallery deleted.");
        } catch (err) {
            toast.error(
                err.response?.data?.message || "Failed to delete gallery."
            );
        }
    };

    const deleteSelectedPhotos = async (album) => {
        if (!isAdmin || !isEditMode) return;

        const selected = selectedPhotos[album.id] || [];

        if (selected.length === 0) return;

        const confirmed = await confirmAction(
            `Delete ${selected.length} selected image${
                selected.length > 1 ? "s" : ""
            } from "${album.title}"?`
        );

        if (!confirmed) return;

        try {
            const res = await deleteGalleryImagesApi(album.id, selected);

            if (res.galleryDeleted || !res.gallery) {
                setAlbums((current) =>
                    current.filter((item) => item.id !== album.id)
                );

                if (selectedAlbumId === album.id) {
                    closeAlbum();
                }
            } else {
                const updatedAlbum = mapGalleryToAlbum(res.gallery);
                setAlbums((current) =>
                    current.map((item) =>
                        item.id === album.id ? updatedAlbum : item
                    )
                );
            }

            setSelectedPhotos((current) => ({
                ...current,
                [album.id]: [],
            }));

            setPhotoIndex(null);
            toast.success("Selected image(s) deleted.");
        } catch (err) {
            toast.error(
                err.response?.data?.message || "Failed to delete images."
            );
        }
    };

    const handleInsertImages = async (albumId, fileList) => {
        if (!isAdmin || !isEditMode || !fileList?.length) return;

        const files = Array.from(fileList).filter((file) =>
            file.type.startsWith("image/")
        );

        if (!files.length) return;

        try {
            setSubmitting(true);
            const res = await addGalleryImagesApi(albumId, files);
            const updatedAlbum = mapGalleryToAlbum(res.gallery);
            setAlbums((current) =>
                current.map((album) =>
                    album.id === albumId ? updatedAlbum : album
                )
            );
            toast.success("Photos added to gallery.");
        } catch (err) {
            toast.error(
                err.response?.data?.message || "Failed to upload photos."
            );
        } finally {
            setSubmitting(false);
        }
    };

    // =========================================================
    // DUMMY NEW GALLERY
    // =========================================================

    const openAddGallery = () => {
        if (!isAdmin || !isEditMode) return;

        setNewGalleryTitle("");
        setNewGalleryImages([]);
        setShowAddGallery(true);
    };

    const closeAddGallery = () => {
        setShowAddGallery(false);
        setNewGalleryTitle("");
        setNewGalleryImages([]);
    };

    const handleNewGalleryImage = (event) => {
        const files = Array.from(event.target.files || []).filter((file) =>
            file.type.startsWith("image/")
        );

        if (!files.length) return;

        setNewGalleryImages((current) => [...current, ...files]);

        // Allow selecting the same file again later.
        event.target.value = "";
    };

    const removeNewGalleryImage = (index) => {
        setNewGalleryImages((current) =>
            current.filter((_, imageIndex) => imageIndex !== index)
        );
    };

    const createGallery = async () => {
        if (!isAdmin || !isEditMode || submitting) return;

        if (!newGalleryImages.length) {
            toast.warn("Please select at least one image.");
            return;
        }

        try {
            setSubmitting(true);
            const res = await createGalleryApi(
                newGalleryTitle.trim() || "New Gallery",
                newGalleryImages
            );
            const createdAlbum = mapGalleryToAlbum(res.gallery);
            setAlbums((current) => [createdAlbum, ...current]);
            closeAddGallery();
            toast.success("Gallery created successfully.");
        } catch (err) {
            toast.error(
                err.response?.data?.message || "Failed to create gallery."
            );
        } finally {
            setSubmitting(false);
        }
    };

    // =========================================================
    // RENDER
    // =========================================================

    return (
        <div className={styles["gallery-page"]}>
            {/* HEADER */}
            <div className={styles["gallery-header"]}>
                <div>
                    <span className={styles["gallery-eyebrow"]}>
                        VEC Alumni
                    </span>

                    <h1>Gallery</h1>

                    <p>
                        Memories, celebrations and moments from our alumni
                        community.
                    </p>
                </div>

                {/* Visible only on /admin/... */}
                {isAdmin && (
                    <button
                        type="button"
                        className={
                            isEditMode
                                ? styles["edit-done-button"]
                                : styles["edit-button"]
                        }
                        onClick={toggleEditMode}
                    >
                        {isEditMode ? (
                            <>
                                <Check size={16} />
                                Save
                            </>
                        ) : (
                            <>
                                <Pencil size={16} />
                                Edit
                            </>
                        )}
                    </button>
                )}
            </div>

            {/* ALBUM GRID */}
            {loading && albums.length === 0 ? (
                <GalleryGridSkeleton count={6} />
            ) : albums.length === 0 ? (
                <>
                    <p className={styles["gallery-status"]}>
                        No photos have been added yet.
                    </p>
                    {isAdmin && !loading && (
                        <div className={styles["gallery-grid"]}>
                            <button
                                type="button"
                                className={styles["blank-gallery-card"]}
                                onClick={() => {
                                    setIsEditMode(true);
                                    setNewGalleryTitle("");
                                    setNewGalleryImages([]);
                                    setShowAddGallery(true);
                                }}
                            >
                                <div className={styles["blank-gallery-icon"]}>
                                    <Plus size={28} />
                                </div>
                                <strong>Add New event</strong>
                            </button>
                        </div>
                    )}
                </>
            ) : (
                <div className={styles["gallery-grid"]}>
                    {albums.map((album) => {
                        const selected = selectedPhotos[album.id] || [];

                        return (
                            <React.Fragment key={album.id}>
                                <article
                                    className={styles["gallery-card"]}
                                >
                                    <div
                                        className={
                                            styles["gallery-image-wrapper"]
                                        }
                                    >
                                        {album.cover ? (
                                            <img
                                                src={album.cover}
                                                alt={album.title}
                                                className={
                                                    styles["gallery-cover"]
                                                }
                                            />
                                        ) : (
                                            <div
                                                className={
                                                    styles[
                                                        "gallery-empty-cover"
                                                    ]
                                                }
                                            >
                                                No Image
                                            </div>
                                        )}

                                        <div
                                            className={styles["photo-count"]}
                                        >
                                            <Images size={14} />
                                            {album.photos.length}
                                        </div>

                                        {/* DELETE ENTIRE GALLERY */}
                                        {isAdmin && isEditMode && (
                                            <button
                                                type="button"
                                                className={
                                                    styles[
                                                        "gallery-delete-button"
                                                    ]
                                                }
                                                onClick={() =>
                                                    deleteGallery(album)
                                                }
                                                title="Delete gallery"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        )}
                                    </div>

                                    <div
                                        className={
                                            styles[
                                                "gallery-card-content"
                                            ]
                                        }
                                    >
                                        <h2>{album.title}</h2>

                                        <div
                                            className={
                                                styles[
                                                    "gallery-card-actions"
                                                ]
                                            }
                                        >
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    openAlbum(album.id)
                                                }
                                            >
                                                View More
                                            </button>

                                        </div>
                                    </div>
                                </article>

                                {/* DELETE BUTTON BELOW THIS CARD */}
                                {isAdmin &&
                                    isEditMode &&
                                    selected.length > 0 && (
                                        <div
                                            className={
                                                styles[
                                                    "selected-delete-bar"
                                                ]
                                            }
                                        >
                                            <span>
                                                {selected.length} image
                                                {selected.length > 1
                                                    ? "s"
                                                    : ""} selected
                                            </span>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    deleteSelectedPhotos(
                                                        album
                                                    )
                                                }
                                            >
                                                <Trash2 size={15} />
                                                Delete Selected
                                            </button>
                                        </div>
                                    )}
                            </React.Fragment>
                        );
                    })}

                    {/* + BLANK GALLERY CARD */}
                    {isAdmin && isEditMode && (
                        <button
                            type="button"
                            className={styles["blank-gallery-card"]}
                            onClick={openAddGallery}
                        >
                            <div
                                className={styles["blank-gallery-icon"]}
                            >
                                <Plus size={28} />
                            </div>

                            <strong>Add New event</strong>

                            <span>
                                Select an image to create a gallery
                            </span>
                        </button>
                    )}
                </div>
            )}

            {!loading && albums.length > 0 && (hasMore || loadingMore) && (
                <InfiniteScrollLoader
                    ref={loadMoreRef}
                    loading={loadingMore}
                    label="Loading more albums..."
                />
            )}

            {/* ALBUM MODAL */}
            {selectedAlbum && createPortal(
                <div
                    className={styles["album-overlay"]}
                    onClick={closeAlbum}
                >
                    <div
                        className={styles["album-modal"]}
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className={styles["album-header"]}>
                            <div className={styles["album-header-left"]}>
                                <span className={styles["album-header-icon"]} aria-hidden="true">
                                    <Images size={19} />
                                </span>
                                <div>
                                    <span className={styles["album-eyebrow"]}>PHOTO ALBUM</span>
                                    <h2>{selectedAlbum.title}</h2>
                                </div>
                            </div>

                            <div className={styles["album-count"]}>
                                {selectedAlbum.photos.length} {selectedAlbum.photos.length === 1 ? "Photo" : "Photos"}
                            </div>

                            <button
                                type="button"
                                className={styles["album-close"]}
                                onClick={closeAlbum}
                                aria-label="Close album"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className={styles["album-grid"]}>
                            {selectedAlbum.photos.map((photo, index) => {
                                const isSelected = (
                                    selectedPhotos[selectedAlbum.id] || []
                                ).includes(photo.id);

                                return (
                                    <div
                                        key={photo.id}
                                        className={`${styles["album-photo-wrapper"]} ${
                                            isSelected
                                                ? styles[
                                                      "album-photo-selected"
                                                  ]
                                                : ""
                                        }`}
                                    >
                                        {/* CHECKBOX IN ADMIN EDIT MODE */}
                                        {isAdmin && isEditMode && (
                                            <label
                                                className={
                                                    styles["photo-checkbox"]
                                                }
                                                onClick={(event) =>
                                                    event.stopPropagation()
                                                }
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    onChange={() =>
                                                        togglePhotoSelection(
                                                            selectedAlbum.id,
                                                            photo.id
                                                        )
                                                    }
                                                />
                                                <span>
                                                    <Check size={13} />
                                                </span>
                                            </label>
                                        )}

                                        <button
                                            type="button"
                                            className={
                                                styles["album-photo"]
                                            }
                                            onClick={() => {
                                                if (isAdmin && isEditMode) {
                                                    togglePhotoSelection(
                                                        selectedAlbum.id,
                                                        photo.id
                                                    );
                                                } else {
                                                    setPhotoIndex(index);
                                                }
                                            }}
                                        >
                                            <img
                                                src={photo.url}
                                                alt={`${selectedAlbum.title} ${
                                                    index + 1
                                                }`}
                                                loading="lazy"
                                            />
                                        </button>
                                    </div>
                                );
                            })}

                            {/* INSERT PHOTOS - ADMIN ONLY */}
                            {isAdmin && isEditMode && (
                                <label
                                    className={styles["album-insert-card"]}
                                    title="Insert multiple images"
                                >
                                    <input
                                        type="file"
                                        accept="image/*"
                                        multiple
                                        onChange={(event) => {
                                            handleInsertImages(
                                                selectedAlbum.id,
                                                event.target.files
                                            );
                                            event.target.value = "";
                                        }}
                                    />

                                    <span className={styles["album-insert-icon"]}>
                                        <Plus size={26} />
                                    </span>

                                    <strong>Insert Photos</strong>
                                    <span>Choose multiple images</span>
                                </label>
                            )}
                        </div>

                        {isAdmin &&
                            isEditMode &&
                            (selectedPhotos[selectedAlbum.id] || [])
                                .length > 0 && (
                                <div
                                    className={
                                        styles["modal-delete-bar"]
                                    }
                                >
                                    <span>
                                        {
                                            selectedPhotos[
                                                selectedAlbum.id
                                            ].length
                                        } selected
                                    </span>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            deleteSelectedPhotos(
                                                selectedAlbum
                                            )
                                        }
                                    >
                                        <Trash2 size={15} />
                                        Delete Selected
                                    </button>
                                </div>
                            )}
                    </div>
                </div>,
                document.body
            )}

            {/* FULL PHOTO VIEWER */}
            {selectedAlbum &&
                photoIndex !== null &&
                selectedAlbum.photos[photoIndex] && createPortal(
                    <div
                        className={styles["photo-viewer"]}
                        onClick={closePhoto}
                    >
                        <button
                            type="button"
                            className={styles["photo-viewer-close"]}
                            onClick={closePhoto}
                        >
                            <X size={24} />
                        </button>

                        {selectedAlbum.photos.length > 1 && (
                            <button
                                type="button"
                                className={`${styles["photo-nav"]} ${styles["photo-nav-prev"]}`}
                                onClick={showPrev}
                            >
                                <ChevronLeft size={28} />
                            </button>
                        )}

                        <img
                            src={selectedAlbum.photos[photoIndex].url}
                            alt={selectedAlbum.title}
                            onClick={(event) =>
                                event.stopPropagation()
                            }
                        />

                        {selectedAlbum.photos.length > 1 && (
                            <button
                                type="button"
                                className={`${styles["photo-nav"]} ${styles["photo-nav-next"]}`}
                                onClick={showNext}
                            >
                                <ChevronRight size={28} />
                            </button>
                        )}
                    </div>,
                    document.body
                )}

            {/* NEW GALLERY MODAL */}
            {showAddGallery && createPortal(
                <div
                    className={styles["add-gallery-overlay"]}
                    onClick={closeAddGallery}
                >
                    <div
                        className={styles["add-gallery-modal"]}
                        onClick={(event) => event.stopPropagation()}
                    >
                        <button
                            type="button"
                            className={styles["add-gallery-close"]}
                            onClick={closeAddGallery}
                        >
                            <X size={20} />
                        </button>

                        <div
                            className={styles["add-gallery-header"]}
                        >
                            <span>NEW GALLERY</span>
                            <h2>Create Gallery</h2>
                            <p>
                                Select an image to create a new dummy
                                gallery.
                            </p>
                        </div>

                        <div
                            className={styles["add-gallery-field"]}
                        >
                            <label>Gallery Name</label>
                            <input
                                type="text"
                                value={newGalleryTitle}
                                onChange={(event) =>
                                    setNewGalleryTitle(
                                        event.target.value
                                    )
                                }
                                placeholder="Enter gallery name"
                            />
                        </div>

                        <div className={styles["new-gallery-upload-area"]}>
                            <label className={styles["image-upload-box"]}>
                                <input
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    onChange={handleNewGalleryImage}
                                />

                                <Plus size={28} />
                                <strong>Insert Images</strong>
                                <span>Choose multiple JPG, PNG or WEBP files</span>
                            </label>

                            {newGalleryImages.length > 0 && (
                                <div className={styles["new-gallery-preview-grid"]}>
                                    {newGalleryImages.map((file, index) => (
                                        <div
                                            key={`${file.name}-${index}`}
                                            className={styles["new-gallery-preview"]}
                                        >
                                            <img
                                                src={URL.createObjectURL(file)}
                                                alt={file.name}
                                            />

                                            <button
                                                type="button"
                                                onClick={() => removeNewGalleryImage(index)}
                                                title="Remove image"
                                            >
                                                <X size={13} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {newGalleryImages.length > 0 && (
                                <p className={styles["new-gallery-image-count"]}>
                                    {newGalleryImages.length} image
                                    {newGalleryImages.length > 1 ? "s" : ""} selected
                                </p>
                            )}
                        </div>

                        <div
                            className={styles["add-gallery-actions"]}
                        >
                            <button
                                type="button"
                                className={styles["cancel-button"]}
                                onClick={closeAddGallery}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className={
                                    styles["create-gallery-button"]
                                }
                                onClick={createGallery}
                            >
                                Create Gallery
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default Gallery;
