export const blobToDataURL = (blob: Blob) => {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (!reader.result) {
        reject(reader.error ?? new Error("Could not parse retrieved data"));
        return;
      }
      resolve(reader.result.toString());
    };
    reader.readAsDataURL(blob);
  });
};
