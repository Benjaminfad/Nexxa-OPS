export function formatDuration(minutes: number) {
  if (!Number.isFinite(minutes) || minutes <= 0) return "-";

  const totalSeconds = Math.round(minutes * 60);
  if (totalSeconds < 60) return `${totalSeconds} sec`;

  const wholeMinutes = Math.round(totalSeconds / 60);
  if (wholeMinutes < 60) return `${wholeMinutes}${wholeMinutes === 1 ? "min" : "mins"}`;

  const hours = Math.floor(wholeMinutes / 60);
  const remainingMinutes = wholeMinutes % 60;
  const hourLabel = `${hours}${hours === 1 ? "hr" : "hrs"}`;

  if (remainingMinutes === 0) return hourLabel;
  return `${hourLabel} ${remainingMinutes}${remainingMinutes === 1 ? "min" : "mins"}`;
}
