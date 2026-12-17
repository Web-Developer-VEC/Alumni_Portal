import api from "./api";

export const getGalleries = async () => {
  const res = await api.get("/gallery");
  return res.data;
};

export const createGalleryApi = async (caption, files) => {
  const formData = new FormData();
  formData.append("caption", caption || "");
  files.forEach((file) => {
    formData.append("photos", file);
  });
  const res = await api.post("/gallery", formData);
  return res.data;
};

export const addGalleryImagesApi = async (galleryId, files) => {
  const formData = new FormData();
  files.forEach((file) => {
    formData.append("photos", file);
  });
  const res = await api.post(`/gallery/${galleryId}/images`, formData);
  return res.data;
};

export const deleteGalleriesApi = async (galleryIds) => {
  const res = await api.post("/gallery/delete", { galleryIds });
  return res.data;
};

export const deleteGalleryImagesApi = async (galleryId, imageIds) => {
  const res = await api.post(`/gallery/${galleryId}/images/delete`, { imageIds });
  return res.data;
};
