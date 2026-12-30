/** The page's own dark at the foot of the hero (sRGB, 0..1), and how high it reaches up, css px. For props that go down into it themselves. */
export function pageEnd(section: Element | null, phone: boolean, height: number): [r: number, g: number, b: number, high: number] {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  const look = section && getComputedStyle(section);
  if (ctx && look) {
    ctx.fillStyle = "#000";
    ctx.fillStyle = look.getPropertyValue("--hero-base").trim() || "#000";
    ctx.fillRect(0, 0, 1, 1);
  }
  const [r, g, b] = ctx?.getImageData(0, 0, 1, 1).data ?? [0, 0, 0];
  const share = (look && parseFloat(look.getPropertyValue("--hero-fade-desktop"))) || 22;
  return [r / 255, g / 255, b / 255, phone ? 48 : (share / 100) * height];
}
