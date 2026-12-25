// The header above a chat, with the Jira tickets it's working on. Used as a layout's pane header:
//   "pane": { "header": { "content": { "mod": "jira-lens" } } }
// Tickets come from the terminal's `jira` label (pinned in the popup, or set by an agent with
// `hc label t7 jira=PROJ-1,PROJ-2`) and its git branch. Click one to read it. The rest is adapted from Herdr's `sheet-pane` header
// (github.com/herdrdev/herdr-app, Apache-2.0; see THIRD_PARTY.md).

import { div, svg, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { panes, terminals, props, run, theme, home } from "herdr";

const SHOWN = 4;

function icon(p, size, color) {
  if (!p?.icon) return null;
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

function folder(cwd) {
  if (!cwd) return "";
  const h = home();
  return cwd === h ? "~" : cwd.startsWith(h + "/") ? "~" + cwd.slice(h.length) : cwd;
}

// Text colours that stay readable on a program's own background.
function programInk(theme, background) {
  const rgb = [1, 3, 5].map((i) => parseInt(background.slice(i, i + 2), 16));
  const linear = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  const light = 0.2126 * linear(rgb[0]) + 0.7152 * linear(rgb[1]) + 0.0722 * linear(rgb[2]);
  const ink = (light + 0.05) / 0.05 >= 1.05 / (light + 0.05) ? 0 : 255;
  const mix = (w) => "#" + rgb.map((c) => Math.round(c + (ink - c) * w).toString(16).padStart(2, "0")).join("");
  const foreground = mix(1);
  return { ...theme, foreground, muted: foreground, dim: mix(0.78), hover: mix(0.12), accent: foreground, working: foreground, blocked: foreground, done: foreground };
}

export const myPane = () => panes().find((p) => p.pane === props()?.pane);

export const pinnedKeys = (terminal, keysIn) => keysIn(terminals().find((x) => x.address === terminal)?.labels?.jira ?? "");

// The pinned tickets first, then the branch's.
export function chatKeys(p, keysIn) {
  return [...new Set([...pinnedKeys(p?.terminal, keysIn), ...keysIn(p?.branch ?? "").slice(0, 1)])];
}

function button(t, id, name, command, args) {
  return div().id(id).p(3).rounded(4).text_color(t.dim).hover((s) => s.bg(t.hover).text_color(t.foreground))
    .on_click((_e, cx) => { cx.stop_propagation(); run(command, args); })
    .child(svg(`mods/pane/${name}.svg`).size(14));
}

// `titles` is what's known per key; `dot(info)` draws a ticket's status, `open(key)` reads it.
export function paneHeader({ keys, titles, dot, open, hovered, onHover }) {
  const p = myPane();
  if (!p) return div();
  const pane = p.pane, st = p.status, background = p.program_background;
  const t = background ? programInk(theme(), background) : theme();
  // A program that sets no title leaves the terminal's address ("t16"): that isn't a name.
  const title = p.title && p.title !== p.terminal && !/^t\d+$/.test(p.title) ? p.title : null;
  const name = p.name || ((p.program?.agent || p.program?.shell) && p.program.name) || title || p.program?.name || "terminal";
  const pic = icon(p.program, 14, p.focused ? t.foreground : t.dim);
  const chip = (key) => {
    const d = titles.get(key);
    return h_flex().id(`ph-jira-${pane}-${key}`).h(22).px(8).gap(6).items_center().rounded(6).bg(t.hover).cursor_pointer().min_w(0)
      .hover((s) => s.opacity(0.8)).tooltip(d ? `${key} ${d.summary ?? ""} (${d.status})` : key)
      .on_click((_e, cx) => { cx.stop_propagation(); run("pane.focus", { pane }); open(key); })
      .when(Boolean(d?.status), (el) => el.child(dot(d)))
      .child(div().flex_none().text_size(11.5).font_medium().text_color(t.foreground).child(key))
      // Titles only while there's room for them.
      .when(keys.length <= 2 && Boolean(d?.summary), (el) => el.child(div().min_w(0).max_w(260).truncate().text_size(11.5).text_color(t.dim).child(d.summary)));
  };
  return h_flex().id(`pane-head-${pane}`).size_full().px(14).gap(8).items_center().text_size(12.5)
    .when(!background, (el) => el.bg(t.background))
    .on_hover((on, cx) => onHover(on, cx))
    .on_click(() => run("pane.focus", { pane }))
    .when(Boolean(pic), (el) => el.child(div().flex_none().opacity(p.focused || background ? 1 : 0.6).child(pic)))
    .child(div().flex_none().truncate().max_w(260).font_medium().text_color(p.focused ? t.foreground : t.muted).child(name))
    .children(keys.slice(0, SHOWN).map(chip))
    .when(keys.length > SHOWN, (el) => el.child(div().id(`ph-jira-more-${pane}`).flex_none().text_size(11.5).text_color(t.dim).tooltip(keys.slice(SHOWN).join(", ")).child(`+${keys.length - SHOWN}`)))
    .when(p.zoomed, (el) => el.child(h_flex().id(`ph-zoomed-${pane}`).flex_none().h(20).px(7).gap(5).items_center().rounded(6)
      .bg(t.hover).text_size(11).font_medium().text_color(t.accent).cursor_pointer().tooltip("Show all panes")
      .on_click((_e, cx) => { cx.stop_propagation(); run("pane.zoom", { pane }); })
      .child(svg("mods/pane/unzoom.svg").size(12))
      .child(`Zoomed · ${panes().filter((o) => o.tab === p.tab).length} panes`)))
    .child(div().flex_1().min_w(0).truncate().text_color(t.dim).child(p.branch ? `${folder(p.cwd)} · ${p.branch}` : folder(p.cwd)))
    .when(st === "working", (el) => el.child(svg("mods/workspace-chrome/spinner.svg").size(12).flex_none().text_color(t.working).spin(900)))
    .when(st === "blocked", (el) => el.child(div().flex_none().px(6).h(18).flex().items_center().rounded(5).bg(t.hover).text_size(10.5).font_semibold().text_color(t.blocked).child("Needs you")))
    .when(st === "done", (el) => el.child(div().size(7).flex_none().rounded(4).bg(t.done)))
    .when(hovered, (el) => el
      .child(button(t, `ph-r-${pane}`, "split-right", "pane.split", { direction: "right", pane }))
      .child(button(t, `ph-d-${pane}`, "split-down", "pane.split", { direction: "down", pane }))
      .child(button(t, `ph-z-${pane}`, p.zoomed ? "unzoom" : "zoom", "pane.zoom", { pane }))
      .child(button(t, `ph-x-${pane}`, "close", "pane.close", { pane })));
}
