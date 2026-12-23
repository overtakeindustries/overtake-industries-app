export function imagePath(id: number | null | undefined) {
  return id ? `/api/images/${id}` : null;
}
