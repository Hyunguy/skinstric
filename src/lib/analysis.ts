export type Scores = Record<"race" | "age" | "gender", Record<string, number>>;
export const validText = (value: string) =>
  value.trim().length >= 2 &&
  value.trim().length <= 80 &&
  /^[\p{L}\p{M}]+(?:[ '\u2019.,-][\p{L}\p{M}]+)*$/u.test(value.trim());
export const ranked = (scores: Record<string, number>) =>
  Object.entries(scores).sort((a, b) => b[1] - a[1]);
export const percent = (value: number) => (value * 100).toFixed(2);
export async function submitPhase(phase: "One" | "Two", body: object) {
  const response = await fetch(
    `https://us-central1-api-skinstric-ai.cloudfunctions.net/skinstricPhase${phase}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    },
  );
  if (!response.ok)
    throw new Error(
      "The service could not complete your request. Please try again.",
    );
  const result = await response.json();
  if (phase === "Two")
    for (const category of ["race", "age", "gender"]) {
      const values = result.data?.[category];
      if (
        !values ||
        !Object.keys(values).length ||
        !Object.values(values).every(
          (v) =>
            typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1,
        )
      )
        throw new Error(
          "The service returned incomplete results. Please try again.",
        );
    }
  return result;
}
export function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      reject(new Error("Choose a JPG, PNG or WebP image."));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error("Choose an image smaller than 10 MB."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("This image could not be opened."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () =>
        reject(new Error("This image is damaged or unsupported."));
      image.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas
          .getContext("2d")!
          .drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.88));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
