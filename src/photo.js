// Verkleinert ein Foto auf max. 1600 px (längste Seite) und gibt einen JPEG-Blob zurück
export async function resizeImage(file, maxSize = 1600, quality = 0.82) {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Konvertierung fehlgeschlagen"))), "image/jpeg", quality)
    );
}