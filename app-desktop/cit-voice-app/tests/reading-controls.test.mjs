import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

test("Hiện trực tiếp tốc độ, khoảng nghỉ và phụ đề cùng giá trị đã chọn", async (t) => {
  const vite = await createServer({
    configFile: false,
    server: { hmr: false, middlewareMode: true, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  t.after(() => vite.close());
  const { ReadingControls } = await vite.ssrLoadModule(
    "/src/features/tts/components/ReadingControls.tsx"
  );
  const render = (disabled) =>
    renderToStaticMarkup(
      createElement(ReadingControls, {
        disabled,
        speed: 1.25,
        sentencePauseMs: 800,
        withSubtitles: true,
      })
    );

  const html = render(false);
  assert.doesNotMatch(html, /<details|Tuỳ chọn nâng cao/);
  assert.match(html, /Tốc độ.*Nghỉ giữa các câu.*Kèm phụ đề \.srt/);
  assert.match(html, /type="range"[^>]*value="1\.25"/);
  assert.match(html, /<option value="800" selected="">0,8 giây/);
  assert.match(html, /type="checkbox"[^>]*checked=""/);

  const locked = render(true).match(/<(?:input|select)\b[^>]*>/g);
  assert.equal(locked.length, 4);
  for (const control of locked) {
    assert.match(control, /disabled=""/);
  }
});
