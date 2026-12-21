import { Fragment as e, Teleport as t, compile as n, computed as r, createApp as i, createBlock as a, createCommentVNode as o, createElementBlock as s, createElementVNode as c, createStaticVNode as l, createTextVNode as u, createVNode as d, defineAsyncComponent as f, defineComponent as p, getCurrentInstance as m, h, inject as g, mergeProps as _, nextTick as v, normalizeClass as y, normalizeProps as b, normalizeStyle as x, onBeforeUnmount as S, onMounted as C, onUnmounted as w, onUpdated as T, openBlock as E, provide as D, reactive as O, ref as k, renderList as A, renderSlot as ee, resolveDynamicComponent as j, shallowRef as te, toDisplayString as M, toRef as N, toRefs as P, unref as F, useSlots as I, vModelText as L, vShow as ne, watch as R, watchEffect as z, withDirectives as B, withKeys as V, withModifiers as H } from "vue";
//#region \0rolldown/runtime.js
var re = Object.defineProperty, U = (e, t) => {
	let n = {};
	for (var r in e) re(n, r, {
		get: e[r],
		enumerable: !0
	});
	return t || re(n, Symbol.toStringTag, { value: "Module" }), n;
}, ie = new Set("area base br col embed hr img input link meta param> source track wbr".split(" "));
function ae(e) {
	if (e.nodeType === Node.TEXT_NODE) return e.textContent || "";
	if (e.nodeType === Node.COMMENT_NODE) return `<!--${e.textContent}-->`;
	if (e.nodeType !== Node.ELEMENT_NODE) return "";
	let t = e, n = t.tagName.toLowerCase();
	if (n === "sp-notes") return "";
	if (ie.has(n)) {
		let e = `<${n}`;
		for (let n = 0; n < t.attributes.length; n++) {
			let r = t.attributes[n];
			e += ` ${r.name}="${r.value.replace(/"/g, "&quot;")}"`;
		}
		return e += " >", e;
	}
	let r = `<${n}`;
	for (let e = 0; e < t.attributes.length; e++) {
		let n = t.attributes[e];
		r += ` ${n.name}="${n.value.replace(/"/g, "&quot;")}"`;
	}
	r += ">";
	let i = n === "template" ? t.content.childNodes : t.childNodes;
	for (let e = 0; e < i.length; e++) r += ae(i[e]);
	return r += `</${n}>`, r;
}
function oe(e) {
	let t = "";
	for (let n = 0; n < e.childNodes.length; n++) t += ae(e.childNodes[n]);
	return t;
}
function se(e, t) {
	e.querySelectorAll("sp-before").forEach((e) => {
		let n = oe(e).trim();
		n && (t.before = (t.before ?? "") + n);
	}), e.querySelectorAll("sp-after").forEach((e) => {
		let n = oe(e).trim();
		n && (t.after = (t.after ?? "") + n);
	});
}
function W(e) {
	let t = e.querySelectorAll("sp-slide"), n = [];
	return t.forEach((e, t) => {
		let r = oe(e).trim();
		if (!r) return;
		let i = e.getAttribute("notes") ?? void 0;
		if (!i) {
			let t = e.querySelector("sp-notes");
			t && (i = oe(t).trim());
		}
		n.push({
			html: r,
			editableIndex: parseInt(e.getAttribute(":editable-index") || "0", 10),
			num: parseInt(e.getAttribute("num") || "0", 10) || t + 1,
			steps: parseInt(e.getAttribute("steps") || "0", 10),
			transition: e.getAttribute("transition") || "",
			class: e.getAttribute("class") || void 0,
			transitionDuration: e.hasAttribute("transition-duration") ? parseFloat(e.getAttribute("transition-duration")) : void 0,
			noToc: e.hasAttribute("no-toc"),
			fakeEnd: e.hasAttribute("fake-end"),
			sourceFile: e.getAttribute("data-source-file") || void 0,
			sourceLine: (() => {
				let t = e.getAttribute("data-source-line");
				if (t == null) return;
				let n = parseInt(t, 10);
				return Number.isFinite(n) ? n : void 0;
			})(),
			notes: i
		});
	}), n;
}
function ce(e) {
	let t = [], n = 0;
	for (; n < e.length;) {
		let r = e.indexOf("<sp-slide", n);
		if (r === -1) break;
		let i = e.indexOf("</sp-slide>", r);
		if (i === -1) break;
		t.push(e.slice(r, i + 11).trim().replace(/<span[^>]*data-source-file-(?:push|pop)[^>]*><\/span>/g, "")), n = i + 11;
	}
	return t;
}
function le(e) {
	let t = k(e ?? []), n = k(0), i = r(() => t.value[n.value] ?? null), a = r(() => t.value.length);
	function o(e) {
		e >= 0 && e < t.value.length && (n.value = e);
	}
	function s() {
		n.value < t.value.length - 1 && n.value++;
	}
	function c() {
		n.value > 0 && n.value--;
	}
	function l(e) {
		t.value = e;
	}
	return {
		slides: t,
		currentIndex: n,
		current: i,
		total: a,
		goTo: o,
		nextSlide: s,
		prevSlide: c,
		setSlides: l
	};
}
//#endregion
//#region src/sp-api.ts
var G = O({
	navLocked: !1,
	currentIndex: 0,
	stepIndex: 0,
	total: 0,
	effectiveLast: 0,
	effectiveTotal: 0,
	fakeEndIndices: [],
	toggleNavLock: () => {},
	goTo: (e) => {},
	next: () => {},
	prev: () => {},
	nextSlide: () => {},
	prevSlide: () => {},
	export: () => {},
	dragging: !1,
	editMode: !1,
	devServer: !1,
	config: {},
	_animCommands: {},
	_animActionTypes: {},
	overview: !1,
	showChunkletsBar: !1,
	chunkletDefs: [],
	chunkletMode: !1,
	selectedChunklet: null
}), ue = {}, K = /* @__PURE__ */ new Set();
//#endregion
//#region src/animCommands.ts
function q(e) {
	let t = [], n = "", r = null;
	for (let i = 0; i < e.length; i++) {
		let a = e[i];
		r ? a === r ? r = null : n += a : a === "\"" || a === "'" ? r = a : a === "," ? (t.push(n.trim()), n = "") : n += a;
	}
	return t.push(n.trim()), t;
}
var de = {
	show: {
		apply(e, t) {
			for (let n of e.querySelectorAll(t.selector)) n.classList.add("sp-anim-shown"), n.classList.remove("sp-anim-hidden");
		},
		init(e, t) {
			for (let n of e.querySelectorAll(t.selector)) n.setAttribute("data-sp-animated", "true"), n.classList.add("sp-anim-hidden"), n.classList.remove("sp-anim-shown");
		}
	},
	hide: {
		apply(e, t) {
			for (let n of e.querySelectorAll(t.selector)) n.classList.add("sp-anim-hidden"), n.classList.remove("sp-anim-shown");
		},
		init(e, t) {
			for (let n of e.querySelectorAll(t.selector)) n.setAttribute("data-sp-animated", "true"), n.classList.add("sp-anim-shown"), n.classList.remove("sp-anim-hidden");
		}
	},
	addClass: {
		apply(e, t) {
			if (t.className) for (let n of e.querySelectorAll(t.selector)) n.classList.add(t.className);
		},
		init(e, t) {
			if (t.className) for (let n of e.querySelectorAll(t.selector)) n.setAttribute("data-sp-animated", "true"), n.classList.remove(t.className);
		}
	},
	removeClass: {
		apply(e, t) {
			if (t.className) for (let n of e.querySelectorAll(t.selector)) n.classList.remove(t.className);
		},
		init(e, t) {
			if (t.className) for (let n of e.querySelectorAll(t.selector)) n.setAttribute("data-sp-animated", "true"), n.classList.add(t.className);
		}
	},
	play: {
		apply(e, t) {
			for (let n of e.querySelectorAll(t.selector)) t.rewind && (n.currentTime = 0), n.play().catch(() => {});
		},
		init(e, t) {
			for (let n of e.querySelectorAll(t.selector)) n.pause(), n.currentTime = 0;
		}
	},
	pause: {
		apply(e, t) {
			for (let n of e.querySelectorAll(t.selector)) n.pause();
		},
		init(e, t) {
			for (let n of e.querySelectorAll(t.selector)) n.pause();
		}
	},
	viewbox: {
		init(e, t) {
			let n = e.querySelector(t.selector), r = n?.closest("svg");
			if (!n || !r) return;
			if (r.spOriginalViewbox ??= r.getAttribute("viewBox") ?? "", r.spViewboxStack ??= [], r.spInited ??= /* @__PURE__ */ new Set(), !r.spInited.has(t)) {
				let e = pe(r, n);
				e && r.spViewboxStack.push(e), t._viewboxIndex = r.spViewboxStack.length - 1, r.spInited.add(t), r.spIndex = G.stepIndex === 0 ? 0 : r.spViewboxStack.length - 1;
			}
			if (!r.querySelector("& > animate.spViewbox")) {
				let e = fe("animate");
				e.setAttribute("class", "spViewbox"), e.setAttribute("attributeName", "viewBox"), e.setAttribute("fill", "freeze"), r.appendChild(e);
			}
			let i = r.querySelector("& > animate.spViewbox");
			i && (i.setAttribute("from", r.spOriginalViewbox), i.setAttribute("to", r.spOriginalViewbox), i.setAttribute("dur", "1s"), i.beginElement());
		},
		apply(e, t, n) {
			let r = e.querySelector(t.selector)?.closest("svg");
			r && me(r, t._viewboxIndex, n);
		}
	}
};
function fe(e) {
	return document.createElementNS("http://www.w3.org/2000/svg", e);
}
function pe(e, t) {
	let [n, r, i, a] = e.spOriginalViewbox.split(/\s+/).map(Number);
	if (!(i > 0) || !(a > 0)) return;
	let o = e.getBoundingClientRect(), s = t.getBoundingClientRect(), c = i / o.width, l = a / o.height;
	return `${n + (s.x - o.x) * c} ${r + (s.y - o.y) * l} ${s.width * c} ${s.height * l}`;
}
function me(e, t, n) {
	let r = [...e.spViewboxStack, e.spOriginalViewbox], i = r[t + 1], a = r[t], o = e.querySelector("& > animate.spViewbox");
	if (o && o.getAttribute("to") !== a) {
		if (e.setAttribute("viewBox", i), o.endElement(), n) {
			o.setAttribute("from", a), o.setAttribute("to", a), o.setAttribute("dur", "0"), o.beginElement();
			return;
		}
		o.setAttribute("from", i), o.setAttribute("to", a), o.setAttribute("dur", "300ms"), o.beginElement();
	}
}
function he(e, t) {
	let n = [], r = t.querySelector(e);
	if (r) for (let t = 0; t < r.children.length; t++) n.push({
		type: "show",
		selector: `${e} > :nth-child(${t + 1})`
	});
	return n;
}
G._animCommands = {
	children: {
		countSteps(e, t) {
			if (!t) return 1;
			let n = t.querySelector(e);
			return n ? Math.max(1, n.children.length) : 1;
		},
		parse() {
			return [];
		},
		expand(e, t) {
			return he(e, t).map((e) => [e]);
		},
		init(e, t) {
			let n = t.querySelector(e);
			if (n) for (let e of n.children) e.classList.add("sp-anim-hidden"), e.classList.remove("sp-anim-shown");
		}
	},
	child: {
		countSteps: () => 1,
		parse(e) {
			let t = q(e), n = t[0] ?? "";
			if (!n) return [];
			if (t.length >= 3) {
				let e = parseInt(t[1]), r = parseInt(t[2]);
				return isNaN(e) || isNaN(r) ? [] : [{
					type: "show",
					selector: `${n} > :nth-child(n+${e}):nth-child(-n+${r})`
				}];
			}
			let r = parseInt(t[1] ?? "");
			return isNaN(r) ? [] : [{
				type: "show",
				selector: `${n} > :nth-child(${r})`
			}];
		}
	},
	add: {
		countSteps: () => 1,
		parse(e) {
			let t = q(e);
			return [{
				type: "addClass",
				className: t[0] ?? "",
				selector: t.slice(1).join(",")
			}];
		}
	},
	remove: {
		countSteps: () => 1,
		parse(e) {
			let t = q(e);
			return [{
				type: "removeClass",
				className: t[0] ?? "",
				selector: t.slice(1).join(",")
			}];
		}
	},
	"+class": {
		countSteps: () => 1,
		parse(e) {
			let t = e.trim().split(/\s+/);
			return [{
				type: "addClass",
				className: t[0] ?? "",
				selector: t.slice(1).join(" ")
			}];
		}
	},
	"-class": {
		countSteps: () => 1,
		parse(e) {
			let t = e.trim().split(/\s+/);
			return [{
				type: "removeClass",
				className: t[0] ?? "",
				selector: t.slice(1).join(" ")
			}];
		}
	},
	play: {
		countSteps: () => 1,
		parse(e) {
			let t = q(e);
			return [{
				type: "play",
				selector: t[0] || "video",
				rewind: t.slice(1).includes("rewind")
			}];
		}
	},
	pause: {
		countSteps: () => 1,
		parse(e) {
			return [{
				type: "pause",
				selector: q(e)[0] || "video"
			}];
		}
	},
	viewbox: {
		countSteps: () => 1,
		parse(e) {
			return [{
				type: "viewbox",
				selector: e.trim()
			}];
		}
	}
}, G._animActionTypes = { ...de };
function ge(e) {
	return G._animCommands[e];
}
function _e(e, t) {
	G._animCommands[e] = t;
}
function ve() {
	return Object.keys(G._animCommands);
}
function ye(e, t) {
	G._animActionTypes[e] = t;
}
function be() {
	return Object.keys(G._animActionTypes);
}
//#endregion
//#region src/composables/payload.ts
function J(e) {
	if (e.tagName === "TEMPLATE") {
		let t = document.createElement("div");
		return t.append(e.content.cloneNode(!0)), t.innerHTML;
	}
	return e.textContent || "";
}
function xe(e, t) {
	let n = { ...e };
	for (let [e, r] of Object.entries(t)) {
		if (r === void 0) continue;
		let t = n[e];
		r && typeof r == "object" && !Array.isArray(r) && t && typeof t == "object" && !Array.isArray(t) ? n[e] = xe(t, r) : n[e] = r;
	}
	return n;
}
function Y(e, t) {
	return Array.from(e.querySelectorAll(`script.${t}`)).map(J);
}
function Se(e = document) {
	return Y(e, "sp-content");
}
function Ce(e = document) {
	return Se(e).join("\n");
}
function we(e = document) {
	return Y(e, "sp-chunklets");
}
function Te(e = document) {
	let t = [];
	for (let n of Y(e, "sp-plugins")) {
		let e = n.trim();
		if (e) try {
			let n = JSON.parse(e);
			if (!Array.isArray(n)) {
				console.warn("sp-plugins: payload is not a JSON array, skipping", e.slice(0, 80));
				continue;
			}
			for (let e of n) typeof e == "string" && e ? t.push({ name: e }) : e && typeof e.name == "string" ? t.push({
				name: e.name,
				options: e.options
			}) : console.warn("sp-plugins: invalid entry, skipping", JSON.stringify(e)?.slice(0, 80));
		} catch {
			console.warn("sp-plugins: could not parse payload", e.slice(0, 80));
		}
	}
	return t;
}
function Ee(e = document) {
	let t = [];
	for (let n of Y(e, "sp-config")) {
		let e = n.trim();
		if (e) try {
			let n = JSON.parse(e);
			n && typeof n == "object" && !Array.isArray(n) ? t.push(n) : console.warn("sp-config: payload is not a JSON object, skipping", e.slice(0, 80));
		} catch {
			console.warn("sp-config: could not parse payload", e.slice(0, 80));
		}
	}
	return t;
}
function De(e = document) {
	return Ee(e).reduce((e, t) => xe(e, t), {});
}
function Oe(e = document) {
	return e.getElementById("sp-init");
}
var ke = /<script\b[^>]*\bclass\s*=\s*"[^"]*\bsp-content\b[^"]*"[^>]*>([\s\S]*?)<\/script>/gi;
function Ae(e) {
	let t = new RegExp(ke.source, "gi"), n = [], r;
	for (; (r = t.exec(e)) !== null;) n.push(r[1]);
	return n;
}
//#endregion
//#region src/composables/resources.ts
var je = /* @__PURE__ */ new Map(), Me = /* @__PURE__ */ new Map(), Ne = /* @__PURE__ */ new Map(), Pe = /* @__PURE__ */ new Map(), Fe = [];
function Ie(e) {
	Fe = e.map((e) => new RegExp(e));
}
function Le(e) {
	return Fe.some((t) => t.test(e));
}
var Re = /* @__PURE__ */ new Map();
function ze(e, t) {
	Re.set(e, {
		size: t ? t.length : 0,
		timestamp: Date.now()
	});
}
function Be(e) {
	let t = je.get(e);
	return t || (t = k(void 0), je.set(e, t)), t;
}
function Ve(e) {
	let t = Me.get(e);
	return t || (t = k(void 0), Me.set(e, t)), t;
}
function He(e) {
	if (Le(e)) return Promise.resolve();
	let t = Be(e);
	if (t.value !== void 0) return Promise.resolve();
	if (Ne.has(e)) return Ne.get(e);
	let n = fetch(e).then((e) => {
		if (!e.ok) throw Error(`HTTP ${e.status}`);
		return e.text();
	}).then((n) => {
		t.value = n, ze(e, n), Ne.delete(e);
	}).catch(() => {
		t.value = "", ze(e), Ne.delete(e);
	});
	return Ne.set(e, n), n;
}
function Ue(e) {
	if (Le(e)) return Promise.resolve();
	let t = Ve(e);
	if (t.value !== void 0) return Promise.resolve();
	if (Pe.has(e)) return Pe.get(e);
	let n = fetch(e).then((e) => {
		if (!e.ok) throw Error(`HTTP ${e.status}`);
		return e.blob();
	}).then((e) => new Promise((t, n) => {
		let r = new FileReader();
		r.onload = () => t(r.result), r.onerror = n, r.readAsDataURL(e);
	})).then((n) => {
		t.value = n, ze(e, n), Pe.delete(e);
	}).catch(() => {
		t.value = "", ze(e), Pe.delete(e);
	});
	return Pe.set(e, n), n;
}
function We() {
	let e = [];
	for (let [t, n] of je) n.value !== void 0 && e.push({
		key: t,
		kind: "text",
		value: n.value
	});
	for (let [t, n] of Me) n.value !== void 0 && e.push({
		key: t,
		kind: "binary",
		value: n.value
	});
	return e;
}
function Ge() {
	let e = [];
	for (let [t] of je) {
		let n = Re.get(t);
		e.push({
			path: t,
			size: n?.size ?? 0,
			timestamp: n?.timestamp ?? 0,
			type: "text"
		});
	}
	for (let [t] of Me) {
		let n = Re.get(t);
		e.push({
			path: t,
			size: n?.size ?? 0,
			timestamp: n?.timestamp ?? 0,
			type: "binary"
		});
	}
	return e.sort((e, t) => t.timestamp - e.timestamp);
}
function Ke() {
	for (let e of je.values()) e.value = void 0;
	for (let [e] of je) Re.delete(e);
	Ne.clear();
}
function qe(e) {
	let t = window.location.href, n = new URL(e, t).href;
	for (let [e, r] of je) try {
		if (new URL(e, t).href === n) {
			r.value = void 0, Re.delete(e), Ne.delete(e);
			return;
		}
	} catch {}
}
function Je() {
	for (let e of je.values()) e.value = void 0;
	for (let e of Me.values()) e.value = void 0;
	je.clear(), Me.clear(), Re.clear(), Ne.clear(), Pe.clear();
}
function X(e) {
	let t = je.get(e);
	t && (t.value = void 0);
	let n = Me.get(e);
	n && (n.value = void 0), Re.delete(e);
}
//#endregion
//#region src/composables/customComponents.ts
var Ye = {
	ref: k,
	shallowRef: te,
	reactive: O,
	computed: r,
	watch: R,
	watchEffect: z,
	onMounted: C,
	onUnmounted: w,
	onUpdated: T,
	nextTick: v,
	provide: D,
	inject: g,
	toRef: N,
	toRefs: P
}, Xe = {};
function Ze(e) {
	return Xe[e];
}
function Qe(e, t) {
	let n = t.__spEdit;
	n && (Xe[e] = n), tt(e, t);
}
function $e(e, t) {
	let n = t;
	if (n.__spTrackedWrapper) return n.__spTrackedWrapper;
	let r = p({
		name: `SpTracked${e}`,
		setup(e, { attrs: n, slots: r }) {
			let i = m(), a = () => i.vnode?.el ?? i.subTree?.el ?? null;
			return C(() => {
				let e = i.subTree?.component, t = a();
				e && t && ct.set(t, e);
			}), w(() => {
				let e = a();
				e && ct.delete(e);
			}), () => h(t, n, r);
		}
	});
	n.__spTrackedWrapper = r;
	let i = n.__spEdit;
	return i && (r.__spEdit = i), tt(e, t), tt(e, r), r;
}
var et = /* @__PURE__ */ new WeakMap();
function tt(e, t) {
	et.set(t, e);
}
function nt(e) {
	if (!e) return;
	let t = lt(e);
	if (t) return et.get(t.type);
}
function rt(e) {
	if (e) return Ze(nt(e) ?? e.tagName.toLowerCase());
}
var it = ["sp-drag", "sp-slide"];
function at(e) {
	it = [.../* @__PURE__ */ new Set([
		"sp-drag",
		"sp-slide",
		...e
	])];
}
function ot() {
	return it.join("|");
}
function st() {
	return [...it];
}
var ct = /* @__PURE__ */ new Map();
function lt(e) {
	return e ? ct.get(e) ?? null : null;
}
function ut(e) {
	for (let [t, n] of ct) e(t, n);
}
function dt(e, t) {
	return lt(e)?.props?.[t];
}
function ft(e) {
	let t = e?.vnode?.el ?? e?.subTree?.el;
	e && t && ct.set(t, e);
}
function pt(e) {
	let t = e?.vnode?.el ?? e?.subTree?.el;
	e && t && ct.delete(t);
}
function mt(e, t, n) {
	let r = lt(e);
	if (!r || !r.props) return !1;
	try {
		return r.props[t] = n, !0;
	} catch {
		return !1;
	}
}
function ht(e = document) {
	let t = [];
	return e.querySelectorAll("script[data-sp-components]").forEach((e) => {
		let n = J(e);
		if (n) try {
			let e = JSON.parse(n), r = Array.isArray(e) ? e : e.components;
			if (Array.isArray(r)) for (let e of r) e && typeof e.tag == "string" && t.push({
				tag: e.tag,
				src: e.src,
				inline: e.inline
			});
		} catch (e) {
			console.warn("[sp-components] cannot parse declarator:", e);
		}
	}), t;
}
async function gt(e = ht()) {
	let t = {};
	for (let n of e) {
		let e = await _t(n);
		if (e === void 0) {
			console.warn(`[sp-components] no source for <${n.tag}> (missing src/inline)`);
			continue;
		}
		try {
			let r = St(e);
			t[n.tag] = r, tt(n.tag, r);
			let i = r.__spEdit;
			i && (Xe[n.tag] = i);
		} catch (e) {
			console.warn(`[sp-components] failed to compile <${n.tag}>:`, e);
		}
	}
	return t;
}
async function _t(e) {
	if (e.inline !== void 0) return yt(e.inline);
	if (e.src) {
		let t = Be(e.src);
		if (t.value !== void 0 && t.value !== "") return yt(t.value);
		let n = await fetch(`${vt(e.src)}?_=${Date.now()}`);
		if (n.ok) {
			let t = await n.text();
			return Be(e.src).value = t, t;
		}
	}
}
function vt(e) {
	return e.startsWith("/") ? `/__sp_components${e}` : `/__sp_components/${e}`;
}
function yt(e) {
	return e.replace(/&#39;/g, "'").replace(/&quot;/g, "\"").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}
function bt(e) {
	let t = {}, n = /([\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+)))?/g, r;
	for (; (r = n.exec(e)) !== null;) t[r[1]] = r[2] ?? r[3] ?? r[4] ?? "";
	return t;
}
function xt(e) {
	let t = [], n = 0;
	for (; n < e.length;) {
		let r = e.indexOf("<", n);
		if (r === -1) break;
		let i = /^\s*(template|script|style|sp-edit)\b/.exec(e.slice(r + 1));
		if (!i) {
			n = r + 1;
			continue;
		}
		let a = i[1], o = e.indexOf(">", r);
		if (o === -1) {
			n = r + 1;
			continue;
		}
		let s = e.indexOf(`</${a}`, o);
		if (s === -1) {
			n = o + 1;
			continue;
		}
		let c = e.indexOf(">", s);
		t.push({
			tag: a,
			attrs: bt(e.slice(r + 1 + a.length, o)),
			content: e.slice(o + 1, s)
		}), n = c + 1;
	}
	return t;
}
function St(e, t) {
	let n = t ? `<${t}>` : "component", r = xt(e);
	for (let e of r) if (e.tag === "script" && e.attrs.lang) {
		let t = e.attrs.lang.toLowerCase();
		throw Error(t === "ts" || t === "tsx" || t === "typescript" ? `[sp-components] ${n}: <script lang="ts"> is not supported. Custom SFCs are compiled at runtime in the browser and ship no TypeScript compiler. Drop lang="${e.attrs.lang}" and write plain JavaScript.` : `[sp-components] ${n}: unsupported <script lang="${e.attrs.lang}"> (only plain JS).`);
	}
	if (r.some((e) => e.tag === "style" && e.attrs.scoped !== void 0)) throw Error(`[sp-components] ${n}: <style scoped> is not supported. Use a plain global <style> and namespace your own selectors (e.g. \`.my-widget-*\`) — no scopeId/compileStyle is available in the runtime build.`);
	let i = r.find((e) => e.tag === "template"), a = r.find((e) => e.tag === "script" && e.attrs.setup !== void 0), o = r.find((e) => e.tag === "script" && e.attrs.setup === void 0), s = r.find((e) => e.tag === "sp-edit");
	for (let e of r) e.tag === "style" && Tt(e.content);
	return Dt(i, a, o, s, n);
}
function Ct(e, t) {
	if (e && e.content.trim()) try {
		let t = wt(e.content);
		if (t && typeof t == "object") return t;
	} catch (e) {
		console.warn("[sp-components] could not parse <sp-edit> block:", e);
	}
	let n = t.spEdit ?? t.__spEdit;
	if (n && typeof n == "object") return n;
}
function wt(e) {
	return Function("Vue", `${At("Vue")}\nreturn (${e});`)(Ye);
}
function Tt(e) {
	if (!e) return;
	let t = document.createElement("style");
	t.textContent = e, document.head.appendChild(t);
}
function Et(e) {
	return function(t, n) {
		let r = m();
		return r && (C(() => ft(r)), w(() => pt(r))), e.call(this, t, n);
	};
}
function Dt(e, t, r, i, a) {
	let o;
	e && (o = n(e.content));
	let s;
	if (t) {
		let { setup: e, options: n } = kt(t.content, a);
		s = {
			...n,
			setup: e ? Et(e) : void 0,
			render: o
		};
	} else if (r) {
		let e = Ot(r.content, a);
		s = {
			...e,
			render: e.render ?? o,
			setup: e.setup ? Et(e.setup) : void 0
		};
	} else s = { render: o };
	let c = Ct(i, s);
	return c && (s.__spEdit = c), s;
}
function Ot(e, t) {
	let n = e.replace(/^\s*import\b[^;]*(?:;|$)/gm, "").replace(/^\s*export\s+default\s+/, "return ");
	try {
		let e = Function("Vue", `${At("Vue")}\n${n}`)(Ye);
		return e && typeof e == "object" && "default" in e ? e.default : e ?? {};
	} catch (e) {
		throw Error(`[sp-components] ${t}: failed to compile classic <script>: ${String(e)}`);
	}
}
function kt(e, t) {
	let n = e, r, i, a = [];
	for (let e of n.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) if (e[1] !== "vue") throw Error(`[sp-components] ${t}: <script setup> only supports imports from 'vue' (got "from '${e[1]}'"). Other modules cannot be loaded at runtime.`);
	n = n.replace(/^\s*import\s+[^']*?from\s*['"]vue['"]\s*;?\s*$/gm, "").replace(/^\s*import\s+['"][^"']+['"]\s*;?\s*$/gm, "").replace(/^\s*export\s*\{[^}]*\}\s*;?\s*$/gm, ""), n = n.replace(/const\s+([A-Za-z_$][\w$]*)\s*=\s*defineProps\s*(\([^)]*\))?\s*;?/g, (e, t, n) => (n && (r = jt(n)), t === "props" ? "const props = propsArg;" : `const ${t} = propsArg;`)), n = n.replace(/const\s*\{([^}]*)\}\s*=\s*defineProps\s*(\([^)]*\))?\s*;?/g, (e, t, n) => (n && (r = jt(n)), t.split(",").map((e) => e.trim()).filter(Boolean).map((e) => {
		let t = /([A-Za-z_$][\w$]*)\s*:\s*([A-Za-z_$][\w$]*)/.exec(e);
		return t ? `const ${t[2]} = toRef(propsArg, '${t[1]}');` : `const ${e} = toRef(propsArg, '${e}');`;
	}).join("\n"))), n = n.replace(/const\s+([A-Za-z_$][\w$]*)\s*=\s*defineEmits\s*(\([^)]*\))?\s*;?/g, (e, t, n) => (n && (i = jt(n)), `const ${t} = ctx.emit;`)), n = n.replace(/const\s+([A-Za-z_$][\w$]*)\s*=\s*defineModel\s*(\([^)]*\))?\s*;?/g, (e, n, a) => {
		let { prop: o, typeExpr: s } = Ft((a ?? "()").trim(), t);
		return r = It(r, o, s), i = Lt(i, `update:${o}`), `const ${n} = computed({ get: () => propsArg.${o}, set: (__v) => ctx.emit('update:${o}', __v) });`;
	}), n = n.replace(/\bdefineExpose\s*\(\s*\{([^}]*)\}\s*\)\s*;?/g, (e, t) => (a.push(...t.split(",").map((e) => /[A-Za-z_$][\w$]*/.exec(e.trim())?.[0] ?? "").filter(Boolean)), "")), n = n.replace(/\bdefineProps\s*(\([^)]*\))?\s*;?/g, (e, t) => (t && r === void 0 && (r = jt(t)), "")), n = n.replace(/\bdefineEmits\s*(\([^)]*\))?\s*;?/g, (e, t) => (t && i === void 0 && (i = jt(t)), "")), n = n.replace(/\bdefineModel\s*(\([^)]*\))?\s*;?/g, (e, n) => {
		if (n) {
			let { prop: e, typeExpr: a } = Ft(n.trim(), t);
			r = It(r, e, a), i = Lt(i, `update:${e}`);
		}
		return "";
	});
	let o = Rt(n).filter((e) => !["propsArg", "ctx"].includes(e));
	for (let e of a) o.includes(e) || o.push(e);
	let s = Function("Vue", `${At("Vue")}\nreturn function setup(_props, _ctx) {\n  const propsArg = _props;\n  const ctx = _ctx;\n  ${n}\n  return { ${o.join(", ")} };\n}`)(Ye), c = {};
	return r !== void 0 && (c.props = Nt(r)), i !== void 0 && (c.emits = Pt(i)), a.length && (c.expose = a), {
		setup: s,
		options: c
	};
}
function At(e) {
	return `const { ${Object.keys(Ye).join(", ")} } = ${e};`;
}
function jt(e) {
	return e.trim().replace(/^\((.*)\)$/, "$1").trim();
}
function Mt(e) {
	return Function("Vue", `${At("Vue")}\nreturn (${e});`)(Ye);
}
function Nt(e) {
	return typeof e == "string" ? Mt(e) : e;
}
function Pt(e) {
	return typeof e == "string" ? Mt(e) : e;
}
function Ft(e, t) {
	let n = e.trim(), r = "modelValue";
	if (/^\(\)/.test(n)) return r = "modelValue", {
		prop: r,
		typeExpr: void 0
	};
	let i = /^\(\s*["']([^"']+)["']\s*/.exec(n);
	i ? (r = i[1], n.slice(i[0].length)) : n.replace(/^[^(]+\s*\(\s*/, "").replace(/\s*\)$/, "");
	let a, o = /\(\s*(.*?)\s*\)\s*$/.exec(e);
	if (o && o[1].includes("type:")) {
		let e = /type\s*:\s*([^,)]+)/.exec(o[1]);
		e && (a = e[1].trim());
	}
	return {
		prop: r,
		typeExpr: a
	};
}
function It(e, t, n) {
	let r = typeof e == "string" && e ? Mt(e) : e ?? {};
	return r[t] = n ? { type: Mt(n) } : null, r;
}
function Lt(e, t) {
	let n = typeof e == "string" && e ? Mt(e) : Array.isArray(e) ? [...e] : [];
	return n.includes(t) || n.push(t), n;
}
function Rt(e) {
	let t = [], n = /* @__PURE__ */ new Set(), r = (e) => {
		e && /^[$A-Z_a-z]/.test(e) && (n.add(e), t.push(e));
	}, i = 0, a = 0, o = e.length;
	function s(t) {
		for (a++; a < o;) {
			if (e[a] === "\\") {
				a += 2;
				continue;
			}
			if (e[a] === t) {
				a++;
				return;
			}
			a++;
		}
	}
	function c() {
		for (a++; a < o;) {
			if (e[a] === "\\") {
				a += 2;
				continue;
			}
			if (e[a] === "`") {
				a++;
				return;
			}
			if (e[a] === "$" && e[a + 1] === "{") {
				let t = 1;
				for (a += 2; a < o && t > 0;) {
					if (e[a] === "\\") {
						a += 2;
						continue;
					}
					e[a] === "{" ? t++ : e[a] === "}" && t--, a++;
				}
				continue;
			}
			a++;
		}
	}
	function l() {
		for (; a < o && e[a] !== "\n";) a++;
	}
	function u() {
		for (; a < o && !(e[a] === "*" && e[a + 1] === "/");) a++;
		a += 2;
	}
	let d = /\b(const|let|var|function)\s+([$A-Z_a-z][$\w]*)/y;
	for (; a < o;) {
		let t = e[a];
		if (t === "/" && e[a + 1] === "/") {
			l();
			continue;
		}
		if (t === "/" && e[a + 1] === "*") {
			u();
			continue;
		}
		if (t === "'") {
			s("'");
			continue;
		}
		if (t === "\"") {
			s("\"");
			continue;
		}
		if (t === "`") {
			c();
			continue;
		}
		if (t === "{") {
			i++, a++;
			continue;
		}
		if (t === "}") {
			i = Math.max(0, i - 1), a++;
			continue;
		}
		if (i === 0) {
			d.lastIndex = a;
			let t = d.exec(e);
			if (t) {
				r(t[2]), a = d.lastIndex;
				continue;
			}
		}
		a++;
	}
	return t;
}
//#endregion
//#region src/plugin.ts
function zt(e) {
	let t = document.createElement("style");
	t.textContent = e, document.head.appendChild(t);
}
var Bt = {
	_plugins: [],
	_keymapSetups: [],
	_animCommands: [],
	_animActionTypes: [],
	_domTransforms: [],
	_slideRefinements: [],
	_customComponents: {},
	_teardowns: /* @__PURE__ */ new Map(),
	refineAllSlides(e = document) {
		for (let t of e.querySelectorAll(".sp-slide")) for (let e of this._slideRefinements) e.appliesTo(t) && e.apply(t);
	},
	async register(e) {
		this._plugins.push(e);
		let t = () => {}, n = e.disable ?? [], r = {
			spApi: G,
			addKeymapSetup: n.includes("keymap") ? t : (e) => this._keymapSetups.push(e),
			addAnimCommand: n.includes("anim") ? t : (e, t) => this._animCommands.push({
				name: e,
				handler: t
			}),
			addAnimActionType: n.includes("anim") ? t : (e, t) => this._animActionTypes.push({
				type: e,
				handler: t
			}),
			injectStyle: n.includes("style") ? t : zt,
			addChunklet: n.includes("chunklet") ? t : (e) => G.chunkletDefs.push(e),
			registerComponent: n.includes("component") ? t : (e, t) => {
				let n = $e(e, t);
				this._customComponents[e] = n, Qe(e, n);
			},
			addDomTransform: n.includes("domTransform") ? t : (e) => this._domTransforms.push(e),
			addSlideRefinement: n.includes("slideRefinement") ? t : (e) => this._slideRefinements.push(e)
		}, i = e.activate(r), a = i instanceof Promise ? await i : i;
		if (a) {
			let t = this._teardowns.get(e.name) ?? [];
			t.push(a), this._teardowns.set(e.name, t);
		}
	},
	applyAnimRegistrations() {
		for (let { name: e, handler: t } of this._animCommands) _e(e, t);
		for (let { type: e, handler: t } of this._animActionTypes) ye(e, t);
	},
	unregister(e) {
		let t = this._plugins.findIndex((t) => t.name === e);
		t < 0 || ((this._teardowns.get(e) ?? []).forEach((e) => e()), this._teardowns.delete(e), this._plugins.splice(t, 1));
	}
};
function Vt(e) {
	return e;
}
var Ht = k([]);
function Ut(e) {
	Ht.value.length >= 10 && Ht.value.shift(), Ht.value.push(e);
}
function Wt() {
	Ht.value = [];
}
//#endregion
//#region src/composables/selfClosing.ts
var Gt = [
	"sp-alternatives",
	"sp-anim",
	"sp-drag",
	"sp-img",
	"sp-include",
	"sp-svg",
	"sp-step",
	"sp-style",
	"sp-toc",
	"sp-slide-source",
	"sp-bib",
	"sp-slide",
	"sp-steps",
	"sp-jump",
	"sp-pause",
	"sp-meanwhile",
	"sp-notes",
	"sp-before",
	"sp-after",
	"sp-chunk"
], Kt = new Set(Gt);
function qt(e = []) {
	Kt = /* @__PURE__ */ new Set([...Gt, ...e]);
}
function Jt(e) {
	if (!e.includes("/>")) return e;
	let t = Kt, n = "", r = 0, i = e.length;
	for (; r < i;) {
		let a = e.indexOf("<", r);
		if (a === -1) {
			n += e.slice(r);
			break;
		}
		n += e.slice(r, a);
		let o = e[a + 1];
		if (o === void 0 || !/[a-z]/i.test(o)) {
			n += "<", r = a + 1;
			continue;
		}
		let s = a + 1;
		for (; s < i && !/[\s/>]/.test(e[s]);) s++;
		let c = e.slice(a + 1, s), l = s, u = -1, d = !1;
		for (; l < i;) {
			let t = e[l];
			if (t === "\"" || t === "'") {
				let n = t;
				for (l++; l < i && e[l] !== n;) l++;
				l++;
				continue;
			}
			if (t === ">") {
				d = e[l - 1] === "/", u = l + 1;
				break;
			}
			l++;
		}
		if (u === -1) {
			n += e.slice(a), r = i;
			break;
		}
		let f = e.slice(a, u);
		if (d && t.has(c.toLowerCase())) {
			let e = f.replace(/\/>$/, ">");
			n += `${e}</${c}>`;
		} else n += f;
		r = u;
	}
	return n;
}
//#endregion
//#region src/composables/useSteps.ts
function Yt(e, t) {
	if (!e.trim()) return 0;
	let n = e.split("|").map((e) => e.trim()), r = 0;
	for (let e of n) {
		let n = e.match(/^@(\w+)\((.+)\)$/);
		if (n) {
			let e = ge(n[1]);
			e ? r += e.countSteps(n[2], t) : r += 1;
		} else r += 1;
	}
	return r;
}
function Xt(e) {
	return !e || e === "+1" ? {
		relative: !0,
		value: 1
	} : (e = e.trim(), e.startsWith("+") || e.startsWith("-") ? {
		relative: !0,
		value: parseInt(e, 10)
	} : {
		relative: !1,
		value: parseInt(e, 10)
	});
}
var Zt = ["sp-drag", "sp-slide"];
function Qt(e) {
	let t = [.../* @__PURE__ */ new Set([...Zt, ...e ?? []])];
	return RegExp(`<(${t.join("|")})(\\s[^>]*)?(/?)>`, "gi");
}
function $t(e, t) {
	let n = 0;
	return e.replace(Qt(t), (e, t, r, i) => {
		let a = `<${t} :editable-index="${n}"${i || ""}${r || ""}>`;
		return (r ?? "").includes(":editable-index=") ? e : (n++, a);
	});
}
function en(e) {
	return e.replace(/(\p{Emoji_Presentation})/gu, (e) => `<span style="display: inline-flex; vertical-align: middle; line-height: 0;"><svg viewBox="0 0 100 100" style="width:1em; height:1em; display: inline-block;"><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central">${e}</text></svg></span>`);
}
function tn(e) {
	e.querySelectorAll("sp-pause").forEach((e) => {
		let t = document.createElement("sp-jump");
		t.setAttribute("at", "+1"), e.replaceWith(t);
	}), e.querySelectorAll("sp-meanwhile").forEach((e) => {
		let t = document.createElement("sp-jump");
		t.setAttribute("at", "0"), e.replaceWith(t);
	});
}
function nn(e) {
	let t = 0, n = (e) => {
		let r = Array.from(e.children);
		for (let e of r) e.tagName.toLowerCase() === "sp-step" && (e.getAttribute("also") === null ? t = parseInt(e.getAttribute("from") || "0", 10) : (e.setAttribute("from", String(t)), e.removeAttribute("also"))), n(e);
	};
	n(e);
}
function rn(e) {
	e.querySelectorAll("sp-step").forEach((e) => {
		let t = e.getAttribute("from"), n = e.getAttribute("to"), r = e.getAttribute("until"), i = e.getAttribute("only"), a = e.getAttribute("hide"), o = e.getAttribute("animation");
		function s(e) {
			if (t !== null && e.setAttribute("data-sp-step-from", t), n !== null && e.setAttribute("data-sp-step-to", n), r !== null) {
				let t = parseInt(r, 10);
				isNaN(t) || e.setAttribute("data-sp-step-to", String(t - 1));
			}
			i !== null && (e.setAttribute("data-sp-step-from", i), e.setAttribute("data-sp-step-to", i)), a !== null && e.setAttribute("data-sp-step-hide", ""), o && e.setAttribute("data-sp-step-animation", o);
		}
		let c = Array.from(e.children);
		if (c.length > 0) c.forEach(s), e.replaceWith(...Array.from(e.childNodes));
		else {
			let t = document.createElement("span");
			s(t), t.innerHTML = e.innerHTML, e.replaceWith(t);
		}
	});
}
function an(e) {
	let t = 0, n = 0;
	e.querySelectorAll("[data-sp-step]").forEach((e) => {
		let t = parseInt(e.getAttribute("data-sp-step") || "0", 10);
		t > n && (n = t);
	}), e.querySelectorAll("[data-sp-step-from]").forEach((e) => {
		let t = parseInt(e.getAttribute("data-sp-step-from") || "0", 10);
		t > n && (n = t);
	}), e.querySelectorAll("[data-sp-step-to]").forEach((e) => {
		let t = parseInt(e.getAttribute("data-sp-step-to") || "0", 10);
		t > n && (n = t);
	});
	function r(e) {
		e > n && (n = e);
	}
	function i(n) {
		let a = Array.from(n.children), o = [];
		for (let n of a) {
			let a = n.tagName.toLowerCase(), s = !1, c = !1;
			if (a !== "sp-style") {
				if (a === "sp-jump") {
					let { relative: e, value: i } = Xt(n.getAttribute("at"));
					e ? t += i : t = i, o.push(n), r(t);
					continue;
				}
				if (a === "sp-anim") {
					let i = [null, "false"].includes(n.getAttribute("no-jump")), a = n.getAttribute("at") ?? "+0", o = t, { relative: s, value: c } = Xt(a);
					s ? o += c : o = c - 1, n.setAttribute("at", String(o));
					try {
						o += Yt(n.getAttribute("spec") || "", e);
					} catch (e) {
						console.error("(Caught) Error counting anim spec parts:", e), Ut(`Error counting anim spec parts for <sp-anim> at step ${t}: ${e}`);
					}
					i ? (t = o, r(t)) : r(o);
				}
				if (a === "sp-alternatives") {
					let { relative: e, value: i } = Xt(n.getAttribute("at") ?? "+0");
					e ? t += i : t = i, t += n.childElementCount, r(t - 1), s = !0, c = !0;
				}
				if (a === "sp-steps" || !s && n.hasAttribute("sp-steps")) {
					let e = n.getAttribute("at") ?? "+1", i = [null, "false"].includes(n.getAttribute("no-jump")), o = parseInt(n.getAttribute("every") || "1", 10), l = n.getAttribute("animation") || "", u = t, d = Xt(e);
					d.relative ? u += d.value : u = d.value;
					let f = Array.from(n.children), p = Math.ceil(f.length / o);
					f.forEach((e, t) => {
						e.setAttribute("data-sp-step", String(u + Math.floor(t / o))), l && e.setAttribute("data-sp-step-animation", l);
					});
					let m = u + p - 1;
					if (i ? (t = m, r(t)) : r(m), a === "sp-steps") {
						let e = document.createElement("div");
						e.classList.add("sp-steps-no-tag");
						for (let t of Array.from(n.attributes)) [
							"at",
							"every",
							"animation",
							"no-jump"
						].includes(t.name) || e.setAttribute(t.name, t.value);
						for (; n.firstChild;) e.appendChild(n.firstChild);
						n.replaceWith(e);
					} else n.removeAttribute("sp-steps"), n.removeAttribute("at"), n.removeAttribute("every"), n.removeAttribute("animation"), n.removeAttribute("no-jump");
					s = !0, c = !0;
					continue;
				}
				!s && t > 0 && !n.hasAttribute("data-sp-step") && n.setAttribute("data-sp-step", String(t)), c || i(n);
			}
		}
		for (let e of o) e.remove();
	}
	return i(e), n + 1;
}
function on(e) {
	for (let t of Bt._domTransforms) t(e);
}
function sn(e) {
	let t = document.createElement("div");
	t.innerHTML = e, tn(t), nn(t), rn(t);
	let n = an(t);
	return on(t), {
		html: t.innerHTML,
		steps: n
	};
}
function cn() {
	let e = k(0), t = k(1), n = r(() => e.value === 0), i = r(() => t.value <= 1 || e.value >= t.value - 1);
	function a() {
		e.value < t.value - 1 && e.value++;
	}
	function o() {
		e.value > 0 && e.value--;
	}
	return {
		stepIndex: e,
		totalSteps: t,
		isFirstStep: n,
		isLastStep: i,
		nextStep: a,
		prevStep: o,
		processSlideHtml: sn
	};
}
function ln(e) {
	return e == null ? null : sn(e.html);
}
//#endregion
//#region src/composables/resolveIncludes.ts
async function un(e) {
	let t = Be(e);
	if (t.value !== void 0) return t.value;
	try {
		let n = await fetch(e);
		if (!n.ok) return "";
		let r = await n.text();
		return t.value = r, r;
	} catch {
		return "";
	}
}
function dn(e) {
	return e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
async function fn(e, t = /* @__PURE__ */ new Set(), n = window.location.pathname) {
	let r = /<sp-include\s[^>]*?src="([^"]*)"[^>]*?(\/>|><\/sp-include>)/g, i = `<span style="display:none" data-source-file-push="${n}"></span>`;
	e = e.replace(/<sp-slide[^>]*>/g, (e) => e + i).replace(/<\/sp-slide>/g, (e) => "<span style=\"display:none\" data-source-file-pop></span>" + e);
	let a = [], o;
	for (; (o = r.exec(e)) !== null;) a.push({
		src: o[1],
		index: o.index
	});
	if (a.length === 0) return e;
	let s = a.filter(({ index: t }) => {
		let n = e.slice(0, t);
		return (n.match(/<sp-slide[\s>]/g) || []).length === (n.match(/<\/sp-slide>/g) || []).length;
	}).filter(({ src: e }) => !t.has(e));
	if (s.length === 0) return e;
	let c = await Promise.all(s.map(async ({ src: e }) => {
		t.add(e);
		try {
			let n = await un(e);
			return n = Jt(n), n = $t(n), {
				src: e,
				content: await fn(n, t, e)
			};
		} catch {
			return {
				src: e,
				content: ""
			};
		}
	})), l = e;
	for (let { src: e, content: t } of c) {
		if (!t) continue;
		let n = RegExp(`<sp-include[^>]*?src="${dn(e)}"[^>]*?(\\/?>|><\\/sp-include>)`, "g");
		l = l.replace(n, t);
	}
	return l;
}
function pn(e) {
	if (!e) return null;
	let t = [];
	function n(e) {
		function r(e) {
			let n = e.getAttribute("data-source-file-push");
			n && t.push(n), e.hasAttribute("data-source-file-pop") && t.pop();
		}
		r(e);
		let i = "[data-source-file-push],[data-source-file-pop]";
		if (e.parentElement === null) return;
		n(e.parentElement);
		let a = e.parentElement?.children[0];
		for (; a !== e && a !== null;) a.matches(i) && r(a), a.querySelectorAll(i).forEach(r), a = a?.nextElementSibling;
	}
	if (n(e), t.length === 0) return null;
	let r = t[0];
	for (let e = 1; e < t.length; e++) {
		let n = t[e];
		if (n.startsWith("/")) r = n;
		else {
			let e = r.lastIndexOf("/");
			r = r.slice(0, e + 1) + n;
		}
	}
	return r;
}
//#endregion
//#region node_modules/.pnpm/tinykeys@4.0.0/node_modules/tinykeys/dist/tinykeys.mjs
var mn = [
	"Shift",
	"Meta",
	"Alt",
	"Control"
], hn = 1e3, gn = "keydown", _n = typeof navigator == "object" ? navigator.platform : "", vn = /Mac|iPod|iPhone|iPad/.test(_n) ? "Meta" : "Control", yn = _n === "Win32" ? ["Control", "Alt"] : ["Alt"];
function bn(e) {
	return !!(e.key && e.code && e.getModifierState);
}
function xn(e) {
	let t = e.target;
	return e.repeat || e.isComposing || t !== e.currentTarget && t.matches("[contenteditable],input,select,textarea");
}
function Sn(e, t) {
	return typeof e.getModifierState == "function" ? e.getModifierState(t) || yn.includes(t) && e.getModifierState("AltGraph") : !1;
}
function Cn(e) {
	return e.trim().split(" ").map((e) => {
		let t = e.split(/(?<=\w|\])\+/), n = t.pop(), r = n.match(/^\((.+)\)$/), i = r ? RegExp(`^(?:${r[1]})$`, "iv") : n, a = [], o = [];
		for (let e of t) {
			let t = e.match(/^\[(.*)\]$/), n = t?.[1] ?? e;
			n = n === "$mod" ? vn : n, t ? o.push(n) : a.push(n);
		}
		return [
			a,
			o,
			i
		];
	});
}
function wn(e, [t, n, r]) {
	let i = t.includes("AltGraph");
	return !((r instanceof RegExp ? !(r.test(e.key) || r.test(e.code)) : r.toUpperCase() !== e.key.toUpperCase() && r !== e.code) || t.find((t) => !Sn(e, t)) || mn.find((a) => !t.includes(a) && !n.includes(a) && r !== a && Sn(e, a) && !(i && yn.includes(a))));
}
function Tn(e, t = {}) {
	let n = t.timeout ?? hn, r = t.ignore ?? xn, i = Object.keys(e).map((t) => [
		t,
		Cn(t),
		e[t]
	]), a = /* @__PURE__ */ new Map(), o = null;
	return (e) => {
		if (!bn(e) || r(e)) return;
		let t = [];
		for (let [n, r, o] of i) {
			let [i, ...s] = a.get(n) || r;
			if (!wn(e, i)) Sn(e, e.key) || a.delete(n);
			else if (s.length > 0) a.set(n, s), t.push(n);
			else if (a.delete(n), t.length) console.warn(`tinykeys: Conflict found, "${n}" did not fire, waiting for:`, t);
			else {
				o(e);
				break;
			}
		}
		o && clearTimeout(o), o = setTimeout(() => a.clear(), n);
	};
}
function En(e, t, n = {}) {
	let r = n.event ?? gn, i = Tn(t, n);
	return e.addEventListener(r, i, n.capture), () => {
		e.removeEventListener(r, i, n.capture);
	};
}
//#endregion
//#region src/keymap/manager.ts
var Dn = class {
	constructor(e) {
		this._setups = [], this._unsubscribe = null, this._getContext = e;
	}
	addSetup(e) {
		this._setups.push(e);
	}
	removeSetup(e) {
		let t = this._setups.indexOf(e);
		t >= 0 && this._setups.splice(t, 1);
	}
	_resolve() {
		let e = {};
		for (let t of this._setups) t(e);
		return e;
	}
	_wrapHandlers(e) {
		let t = {};
		for (let [n, r] of Object.entries(e)) {
			let e = r.__bind, i = e?.when, a = e?.preventDefault !== !1;
			t[n] = (e) => {
				i && !i(this._getContext()) || (a && e.preventDefault(), r(e));
			};
		}
		return t;
	}
	rebuild() {
		this._unsubscribe?.();
		let e = this._resolve(), t = this._wrapHandlers(e);
		this._unsubscribe = En(window, t, { ignore: (e) => xn(e) || this._getContext().dragging });
	}
	mount() {
		this.rebuild();
	}
	unmount() {
		this._unsubscribe?.(), this._unsubscribe = null;
	}
};
//#endregion
//#region src/keymap/useKeymap.ts
function On(e) {
	let t = new Dn(e.getContext);
	for (let n of e.setupFns ?? []) t.addSetup(n);
	function n(e) {
		t.addSetup(e), t.rebuild();
	}
	function r(e) {
		t.removeSetup(e), t.rebuild();
	}
	return C(() => t.mount()), w(() => t.unmount()), {
		addSetup: n,
		removeSetup: r,
		rebuild: () => t.rebuild()
	};
}
//#endregion
//#region src/keymap/bind.ts
function kn(e, t) {
	let n = (t) => e(t);
	return t && (n.__bind = t), n;
}
//#endregion
//#region src/keymap/defaults.ts
function An(e) {
	return (t) => {
		t.ArrowRight = t.Space = () => e.next(), t.ArrowLeft = () => e.prev(), t.ArrowUp = () => e.goToPrevBegin(), t.ArrowDown = () => e.goToNextBegin(), t.a = () => e.goToPrevEnd(), t.z = () => e.goToNextEnd(), t.o = () => e.onOverviewToggle?.(), t.Home = () => e.goTo(0), t.End = () => e.goTo(e.total.value - 1), t.f = kn(() => {
			document.fullscreenElement ? document.exitFullscreen().catch(() => {}) : document.documentElement.requestFullscreen().catch(() => {});
		}, { preventDefault: !1 }), t.Escape = kn(() => {
			document.fullscreenElement && document.exitFullscreen().catch(() => {}), e.onOverviewExit?.(), e.onBlackoutExit?.();
		}, { preventDefault: !1 });
		let n = { when: (e) => !e.authoring };
		t.p = kn(() => e.onPresenterToggle?.(), n), t.g = () => e.onGoPrompt?.(), t.b = kn(() => e.onBlackoutToggle?.(), n), t.d = () => e.onDevPaneToggle?.(), t.c = () => e.onChunkBarToggle?.();
	};
}
//#endregion
//#region src/composables/useNavigation.ts
function jn(e, t) {
	let n = [An(e), ...t?.extraSetups ?? []], { rebuild: r } = On({
		getContext: t?.getContext ?? (() => ({
			overview: !1,
			presenter: !1,
			blackout: !1,
			devPane: !1,
			dragging: G.dragging,
			goPrompt: !1,
			authoring: !1
		})),
		setupFns: n
	}), i = 0, a = 0;
	function o(e) {
		i = e.touches[0].clientX, a = e.touches[0].clientY;
	}
	function s(t) {
		if (G.dragging) return;
		let n = t.changedTouches[0].clientX - i, r = t.changedTouches[0].clientY - a;
		Math.abs(n) < 30 && Math.abs(r) < 30 || Math.abs(n) < Math.abs(r) || (n < 0 ? e.isLastStep.value ? e.currentIndex.value < e.total.value - 1 && e.next() : e.nextStep() : e.isFirstStep.value ? e.currentIndex.value > 0 && e.prev() : e.prevStep());
	}
	return C(() => {
		window.addEventListener("touchstart", o, { passive: !0 }), window.addEventListener("touchend", s, { passive: !0 });
	}), w(() => {
		window.removeEventListener("touchstart", o), window.removeEventListener("touchend", s);
	}), { rebuildKeymap: r };
}
//#endregion
//#region src/composables/usePresenter.ts
function Mn() {
	let e = k(null), t = null;
	try {
		t = new BroadcastChannel("sp-presenter");
	} catch {}
	let n = /* @__PURE__ */ new Map();
	t && t.addEventListener("message", (e) => {
		let t = e.data ?? {}, r = n.get(t.type);
		r && r.forEach((e) => e(t));
	});
	let i = r(() => e.value !== null && !e.value.closed);
	function a() {
		let t = new URL(window.location.href);
		t.searchParams.set("presenter", "1");
		let n = window.open(t.toString(), "sp-presenter", "width=1280,height=720");
		n && (e.value = n);
	}
	function o() {
		e.value && !e.value.closed && e.value.close(), e.value = null;
	}
	function s(e, n) {
		t?.postMessage(n === void 0 ? { type: e } : {
			type: e,
			...n
		});
	}
	function c(e, t) {
		return n.has(e) || n.set(e, /* @__PURE__ */ new Set()), n.get(e).add(t), () => n.get(e)?.delete(t);
	}
	function l(e, t) {
		s("sync", {
			slide: e,
			step: t
		});
	}
	function u(e) {
		s("blackout", { active: e });
	}
	return w(() => {
		t?.close();
	}), {
		presenterWindow: e,
		presenterActive: i,
		openPresenterWindow: a,
		closePresenter: o,
		send: s,
		onMessage: c,
		syncState: l,
		syncBlackout: u,
		channel: t
	};
}
//#endregion
//#region src/composables/useScale.ts
function Nn(e = 1920, t = 1080) {
	let n = k(window.innerWidth), i = k(window.innerHeight);
	function a() {
		n.value = window.innerWidth, i.value = window.innerHeight;
	}
	let o = r(() => {
		let r = Math.min(n.value / e, i.value / t);
		return Math.min(r, 10);
	}), s = r(() => {
		let r = o.value;
		return {
			transform: `scale(${r}) translate(${(n.value - e * r) / (2 * r)}px, ${(i.value - t * r) / (2 * r)}px)`,
			transformOrigin: "top left",
			width: e + "px",
			height: t + "px",
			"--slide-transform-scale": `${o.value}`
		};
	}), c = r(() => ({
		width: n.value + "px",
		height: i.value + "px"
	}));
	return C(() => {
		a(), window.addEventListener("resize", a);
	}), w(() => {
		window.removeEventListener("resize", a);
	}), {
		transformStyle: s,
		containerStyle: c
	};
}
//#endregion
//#region src/composables/useStorage.ts
var Pn = "sp-config", Fn = {
	navLocked: !1,
	navMode: "present",
	overviewScale: .15,
	proMode: !1,
	logSteps: !1,
	darkMode: "light"
};
function In() {
	try {
		let e = localStorage.getItem(Pn);
		return e ? {
			...Fn,
			...JSON.parse(e)
		} : { ...Fn };
	} catch {
		return { ...Fn };
	}
}
var Ln = O(In());
R(Ln, () => {
	try {
		localStorage.setItem(Pn, JSON.stringify(Ln));
	} catch {}
}, { deep: !0 });
function Rn() {
	return Ln;
}
function zn() {
	for (let e of Object.keys(Ln)) e in Fn ? Ln[e] = Fn[e] : delete Ln[e];
}
//#endregion
//#region src/composables/useSlideRefinement.ts
function Bn(e) {
	function t() {
		let t = e.root();
		t && Bt.refineAllSlides(t);
	}
	let n = () => v(t);
	return R([
		e.currentIndex,
		e.stepIndex,
		e.contentVersion
	], n, { flush: "post" }), n(), {
		run: t,
		schedule: n
	};
}
//#endregion
//#region src/composables/useChunklets.ts
function Vn(e) {
	let t = [], n = /<sp-chunk\b([^>]*)>([\s\S]*?)<\/sp-chunk>/gi, r;
	for (; (r = n.exec(e)) !== null;) {
		let e = r[1], n = /name="([^"]*)"/.exec(e)?.[1];
		if (!n) continue;
		let i = (/params="([^"]*)"/.exec(e)?.[1] || "").split(",").map((e) => e.trim()).filter(Boolean), a = r[2].replace(/^\s*\n/m, "").replace(/\n\s*$/m, "");
		if (!a) continue;
		let o = /data-kind="([^"]*)"/.exec(e)?.[1] === "typst" ? "typst" : "html";
		t.push({
			name: n,
			params: i,
			html: a,
			kind: o
		});
	}
	return t;
}
function Hn(e) {
	let t = /* @__PURE__ */ new Map();
	for (let n of e) t.has(n.name) && console.warn(`sp-chunklets: duplicate chunklet "${n.name}" — later definition wins`), t.set(n.name, n);
	return Array.from(t.values());
}
function Un(e) {
	let t = [];
	return e.querySelectorAll("sp-chunk").forEach((e) => {
		let n = e.getAttribute("name");
		if (!n) return;
		let r = (e.getAttribute("params") || "").split(",").map((e) => e.trim()).filter(Boolean), i = e.innerHTML.replace(/^\s*\n/m, "").replace(/\n\s*$/m, "");
		if (!i) return;
		let a = e.getAttribute("data-kind") === "typst" ? "typst" : "html";
		t.push({
			name: n,
			params: r,
			html: i,
			kind: a
		});
	}), t;
}
function Wn(e, t) {
	return e.replace(/\$(\w+)/g, (e, n) => n in t ? String(t[n]) : `$${n}`);
}
function Gn(e) {
	if (e.params.length === 0) return "instant";
	let t = e.params.includes("w"), n = e.params.includes("h");
	return t || n ? "drag" : "click";
}
function Kn() {
	let e = document.querySelector(".sp-scale-wrap");
	if (!e) return 1;
	let t = window.getComputedStyle(e).transform;
	if (!t || t === "none") return 1;
	let n = t.match(/matrix\(([^)]+)\)/);
	if (n) return parseFloat(n[1].split(", ")[0]) || 1;
	let r = t.match(/matrix3d\(([^)]+)\)/);
	return r && parseFloat(r[1].split(", ")[0]) || 1;
}
//#endregion
//#region src/composables/dragEditing.ts
var Z = k("idle"), qn = "sp-drag-saved-flash", Jn = null, Yn = null;
function Xn() {
	Jn && clearTimeout(Jn), Yn && clearTimeout(Yn), Z.value = "saving", Yn = setTimeout(() => Zn(), 4e3);
}
function Zn(e = !1) {
	Yn && clearTimeout(Yn), Z.value = "saved";
	let t = (() => {
		if (!e) return !1;
		try {
			return sessionStorage.setItem(qn, "1"), !0;
		} catch {
			return !1;
		}
	})();
	Jn && clearTimeout(Jn), Jn = setTimeout(() => {
		if (Z.value = "idle", t) try {
			sessionStorage.removeItem(qn);
		} catch {}
	}, 2200);
}
function Qn() {
	Yn && clearTimeout(Yn), Jn && clearTimeout(Jn), Z.value = "error", Jn && clearTimeout(Jn), Jn = setTimeout(() => {
		Z.value = "idle";
	}, 4e3);
}
function $n() {
	try {
		let e = sessionStorage.getItem(qn);
		return sessionStorage.removeItem(qn), e === "1" ? (Z.value = "saved", Jn && clearTimeout(Jn), Jn = setTimeout(() => {
			Z.value = "idle";
		}, 2200), !0) : !1;
	} catch {
		return !1;
	}
}
var er = /* @__PURE__ */ new Map(), Q = null, tr = !1, nr = !1, rr = "sp-drag-edit-target";
function ir(e) {
	try {
		sessionStorage.setItem(rr, JSON.stringify({
			index: e.index,
			slide: e.slide
		}));
	} catch {}
}
function ar() {
	try {
		sessionStorage.removeItem(rr);
	} catch {}
}
var or = 0;
function sr() {
	or++;
}
function cr() {
	setTimeout(() => {
		or = Math.max(0, or - 1);
	}, 0);
}
function lr(e) {
	return e.el.isConnected && !!e.el.closest(".sp-slide-current") && !e.el.closest(".sp-overview");
}
function ur(e) {
	let t = parseInt(window.getComputedStyle(e.el).zIndex, 10);
	return isNaN(t) ? 0 : t;
}
function dr(e, t) {
	let n = [];
	for (let r of er.values()) lr(r) && fr(r.el, e, t) && n.push(r);
	return n.sort((e, t) => {
		let n = ur(e), r = ur(t);
		return n === r ? e.el.compareDocumentPosition(t.el) & Node.DOCUMENT_POSITION_PRECEDING ? -1 : 1 : r - n;
	});
}
function fr(e, t, n) {
	let r = e.getBoundingClientRect();
	if (t < r.left || t > r.right || n < r.top || n > r.bottom) return !1;
	let i = 0, a = window.getComputedStyle(e).transform;
	if (a && a !== "none") {
		let e = a.match(/matrix\(([^)]+)\)/) || a.match(/matrix3d\(([^)]+)\)/);
		if (e) {
			let t = e[1].split(",").map((e) => parseFloat(e.trim()));
			i = Math.atan2(t[1], t[0]);
		}
	}
	let o = Kn(), s = t - (r.left + r.width / 2), c = n - (r.top + r.height / 2), l = Math.cos(i), u = Math.sin(i), d = s * l + c * u, f = -s * u + c * l, p = .5;
	return Math.abs(d) <= o * e.offsetWidth / 2 + p && Math.abs(f) <= o * e.offsetHeight / 2 + p;
}
var pr = [], mr = !1;
function hr() {
	mr = !0;
}
function gr(e) {
	let t = dr(e.clientX, e.clientY);
	if (t.length === 0) {
		pr = [], mr = !1;
		return;
	}
	let n = Q && lr(Q) ? Q : null;
	if (!mr && n && t.includes(n)) {
		let e = pr.indexOf(n);
		if (e !== -1) {
			mr = !1, Sr(pr[(e + 1) % pr.length]);
			return;
		}
	}
	mr = !1, pr = t.slice(), Sr(t[0]);
}
function _r(e) {
	if (!Q || or > 0) return;
	let t = e.target;
	if (t instanceof Element && !t.closest(".sp-edit-quit-btn") && !Q.el.contains(t)) {
		for (let e of er.values()) if (e.el.contains(t)) return;
		ar(), Q.saveAndEnd();
	}
}
function vr(e) {
	er.set(e.el, e), tr ||= (document.addEventListener("dblclick", gr, !0), !0), nr ||= (document.addEventListener("click", _r), !0);
}
function yr(e) {
	er.delete(e), Q && Q.el === e && (Q = null, G.dragging = !1, br());
}
function br() {
	document.body.classList.toggle("sp-editing-drag", G.dragging);
}
function xr() {
	return Q !== null;
}
function Sr(e) {
	if (!lr(e)) return;
	let t = Q;
	t !== e && (Q = e, G.dragging = !0, ir(e), br(), t && t.saveAndEnd(), e.begin());
}
function Cr(e) {
	Q === e && (Q = null, G.dragging = !1, br());
}
function wr() {
	Q && (ar(), Q.saveAndEnd());
}
function Tr() {
	ar();
}
function Er(e) {
	if (Q) return !1;
	let t = null;
	try {
		let e = sessionStorage.getItem(rr);
		if (!e) return !1;
		t = JSON.parse(e);
	} catch {
		return !1;
	}
	return !t || typeof t.index != "number" || t.index < 0 || t.index !== e.index || t.slide !== e.slide ? !1 : (Sr(e), !0);
}
//#endregion
//#region src/composables/componentEditOptimistic.ts
var Dr = /* @__PURE__ */ new Map();
function Or(e, t, n) {
	let r = Dr.get(e) ?? {};
	r[t] = n, Dr.set(e, r);
}
function kr(e, t) {
	let n = Dr.get(e);
	if (!n) return;
	let { [t]: r, ...i } = n;
	Object.keys(i).length ? Dr.set(e, i) : Dr.delete(e);
}
function Ar(e, t) {
	for (let n of Array.from(e.querySelectorAll("*"))) {
		let e = n.getAttribute(":editable-index");
		if (e != null && e !== "" && parseInt(e, 10) === t) return n;
	}
	return null;
}
function jr(e) {
	let t = {}, n = null;
	try {
		n = e.getAttribute("data-sp-edit");
	} catch {
		return t;
	}
	if (!n) return t;
	let r;
	try {
		r = JSON.parse(n);
	} catch {
		return t;
	}
	let i = r?.controls;
	if (!Array.isArray(i)) return t;
	for (let e of i) e && typeof e == "object" && typeof e.key == "string" && e.value !== void 0 && (t[e.key] = e.value);
	return t;
}
function Mr(e) {
	for (let [t, n] of Array.from(Dr)) {
		let r = Ar(e, t);
		if (!r) continue;
		let i = jr(r), a = lt(r)?.props, o = {};
		for (let [e, t] of Object.entries(n)) i[e] !== t && (a && a[e] === t || (o[e] = t, mt(r, e, t)));
		Object.keys(o).length ? Dr.set(t, o) : Dr.delete(t);
	}
}
//#endregion
//#region src/composables/useEditControls.ts
var Nr = Rn(), $ = O({
	element: null,
	controls: [],
	site: {}
}), Pr = k(!1), Fr = /* @__PURE__ */ new Set(), Ir = k(!1), Lr = k(null);
function Rr(e, t) {
	return Lr.value != null && Lr.value !== e && zr(), Fr.add(t), Lr.value = e, Ir.value = !0, () => {
		Fr.delete(t), Lr.value === e && (Lr.value = null), Ir.value = Fr.size > 0;
	};
}
function zr() {
	for (let e of [...Fr]) e();
	Fr.clear(), Lr.value = null, Ir.value = !1;
}
var Br = 0;
function Vr() {
	return Br > 0;
}
var Hr = null;
function Ur(e) {
	if (!e) return null;
	try {
		return JSON.parse(e);
	} catch {
		return null;
	}
}
function Wr(e) {
	let t = Ur(e.getAttribute("data-sp-edit-site")) ?? {}, n = {};
	typeof t.file == "string" && (n.file = t.file), typeof t.line == "number" && (n.line = t.line), typeof t.offset == "number" && (n.offset = t.offset), typeof t.fn == "string" && (n.fn = t.fn), typeof t.ord == "number" && (n.ord = t.ord), typeof t.inst == "number" && (n.inst = t.inst), typeof t.editableIndex == "number" && (n.editableIndex = t.editableIndex);
	let r = e.getAttribute("editable-index") ?? e.getAttribute(":editable-index");
	if (n.editableIndex === void 0 && r != null && r !== "") {
		let e = parseInt(r, 10);
		Number.isNaN(e) || (n.editableIndex = e);
	}
	if (typeof t.tag == "string" && (n.tag = t.tag), n.tag === void 0 && (n.tag = nt(e) ?? e.tagName.toLowerCase()), !n.file) {
		let e = document.querySelector("#sp-presentation")?.getAttribute("data-sp-filepath");
		e && (n.file = e);
	}
	return n;
}
function Gr(e) {
	let t = Ur(e.getAttribute("data-sp-edit"))?.controls, n = [];
	if (Array.isArray(t)) for (let e of t) typeof e == "object" && e && typeof e.key == "string" && n.push(e);
	let r = rt(e);
	if (!r) return n;
	let i = /* @__PURE__ */ new Map();
	for (let e of n) i.set(e.key, e);
	let a = [...n];
	for (let [e, t] of Object.entries(r)) {
		if (i.has(e) || !t || typeof t != "object") continue;
		let n = {
			key: e,
			kind: String(t.kind ?? "string")
		};
		for (let e of [
			"min",
			"max",
			"step",
			"label",
			"options",
			"placeholder",
			"default"
		]) t[e] !== void 0 && (n[e] = t[e]);
		a.push(n);
	}
	return a;
}
function Kr(e, t) {
	if (!e) return t;
	let n = lt(e)?.props;
	return n ? t.map((e) => {
		if (e.value !== void 0) return e;
		let t = n[e.key];
		return t === void 0 ? e : {
			...e,
			value: t
		};
	}) : t;
}
function qr(e) {
	return !!e.getAttribute("data-sp-edit-site") || Jr(e);
}
function Jr(e) {
	return !!rt(e) && !!lt(e);
}
function Yr(e) {
	if (!(e instanceof Element)) return null;
	let t = e;
	for (; t && t !== document.documentElement;) {
		if (t.getAttribute?.("data-sp-edit") || t.isConnected && rt(t) && lt(t)) return t;
		t = t.parentElement;
	}
	return null;
}
function Xr(e) {
	Vr() || (e ? ($.element = e, $.controls = Kr(e, Gr(e)), $.site = Wr(e), Hr = (e.getAttribute("data-sp-edit-site") ?? "").trim() || null, Pr.value = !0, Qr()) : Zr());
}
function Zr() {
	$.element = null, $.controls = [], $.site = {}, Hr = null, Pr.value = !1, Qr();
}
function Qr() {
	document.body.classList.toggle("sp-edit-selected", Pr.value);
}
var $r = /* @__PURE__ */ new Set();
function ei() {
	let e = /* @__PURE__ */ new Set();
	document.querySelectorAll("*").forEach((t) => {
		qr(t) && e.add(t);
	});
	for (let t of e) $r.has(t) || t.classList.add("sp-editable");
	for (let t of $r) e.has(t) || t.classList.remove("sp-editable");
	$r.clear(), e.forEach((e) => $r.add(e));
}
function ti() {
	for (let e of $r) e.classList.remove("sp-editable");
	$r.clear();
}
function ni(e) {
	document.body.classList.toggle("sp-authoring", e);
}
function ri(e) {
	if (!Pr.value || !Hr) return !1;
	let t = $.element;
	if (t && t.isConnected && t.getAttribute("data-sp-edit-site") === Hr) return !0;
	let n = null;
	for (let t of e.querySelectorAll("[data-sp-edit-site]")) if ((t.getAttribute("data-sp-edit-site") ?? "").trim() === Hr) {
		n = t;
		break;
	}
	return n ? ($.element = n, $.controls = Kr(n, Gr(n)), $.site = Wr(n), !0) : !1;
}
async function ii(e, t, n) {
	let r = n ?? $.site;
	await ai($.element, r, e, t);
}
async function ai(e, t, n, r) {
	let i = t, a = !!(i.file && i.fn && i.ord != null), o = !!(i.file && i.editableIndex != null);
	if (!i.file || !a && !o) throw Qn(), Error(`No writable source anchor for property ${n.key}`);
	let s = lt(e), c = s?.props?.[n.key], l = mt(e, n.key, r);
	l && i.editableIndex != null && Or(i.editableIndex, n.key, r), Xn();
	let u = n.value;
	try {
		let e = await oi(i, n.key, n.kind, r, u), t = await si(e);
		if (e.status === 409 && !e.ok && (e = await oi(i, n.key, n.kind, r, void 0), t = await si(e)), !e.ok || !t.ok) throw Error(t.error ?? `set-prop failed (${e.status})`);
		n.value = r, Zn();
	} catch (t) {
		throw l && i.editableIndex != null && (kr(i.editableIndex, n.key), c === void 0 ? s && delete s.props[n.key] : mt(e, n.key, c)), Qn(), t;
	}
}
async function oi(e, t, n, r, i) {
	return fetch("/__sp_edit", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			action: "set-prop",
			site: e,
			key: t,
			value: r,
			kind: n,
			old: typeof i == "string" || typeof i == "number" || typeof i == "boolean" ? i : void 0,
			editableTags: e.editableIndex == null ? void 0 : st()
		})
	});
}
async function si(e) {
	try {
		return await e.json();
	} catch {
		return {};
	}
}
function ci(e, t) {
	let n = (t) => {
		if (!e() || G.editMode) return;
		let n = t.target;
		if (n && (n.closest(".sp-edit-panel") || n.closest(".sp-comp-edit-layer"))) return;
		let r = Yr(t.target);
		r && (G.editMode = !0, Xr(r));
	}, r = (e) => {
		if (e.detail !== 3 || !t() || G.editMode) return;
		let n = e.target;
		if (n && (n.closest(".sp-edit-panel") || n.closest(".sp-comp-edit-layer"))) return;
		let r = Yr(e.target);
		r && (Nr.navMode = "authoring", G.editMode = !0, Xr(r));
	}, i = (t) => {
		if (Vr() || !e()) return;
		let n = t.target;
		if (!G.editMode || n && n.closest(".sp-edit-panel") || n && n.closest(".sp-comp-edit-layer")) return;
		let r = Yr(t.target);
		r ? Ir.value && $.element === r ? (Zr(), zr()) : Xr(r) : (Pr.value || Ir.value) && (Zr(), zr());
	};
	return document.addEventListener("dblclick", n), document.addEventListener("click", r), document.addEventListener("pointerdown", i, !0), R(G, (e) => {
		!e.editMode && Pr.value && Zr();
	}), () => {
		document.removeEventListener("dblclick", n), document.removeEventListener("click", r), document.removeEventListener("pointerdown", i, !0);
	};
}
//#endregion
//#region src/composables/editDrafts.ts
var li = O({});
function ui(e) {
	return e.key in li ? li[e.key] : e.value;
}
function di(e, t) {
	li[e] = t;
}
function fi() {
	for (let e of Object.keys(li)) delete li[e];
}
function pi(e) {
	for (let t of e) {
		if (!(t.key in li)) continue;
		let e = li[t.key];
		(e === t.value || e != null && t.value != null && String(e) === String(t.value)) && delete li[t.key];
	}
}
function mi(e) {
	return JSON.stringify([
		e.file ?? "",
		e.fn ?? "",
		e.ord ?? "",
		e.tag ?? "",
		e.inst ?? "",
		e.editableIndex ?? ""
	]);
}
function hi() {
	let e = mi($.site);
	R(() => $.element, () => {
		let t = mi($.site);
		t !== e && fi(), e = t;
	}), R(() => $.controls, (e) => pi(e), { deep: !0 });
}
//#endregion
//#region src/components/SpEditPanel.vue?vue&type=script&setup=true&lang.ts
var gi = { class: "sp-edit-panel-head" }, _i = ["title"], vi = { class: "sp-edit-panel-body" }, yi = { class: "sp-edit-field-label" }, bi = { class: "sp-edit-field-control" }, xi = [
	"min",
	"max",
	"step",
	"value",
	"onInput",
	"onChange",
	"onKeyup"
], Si = [
	"min",
	"max",
	"step",
	"value",
	"onInput",
	"onChange"
], Ci = [
	"min",
	"max",
	"step",
	"value",
	"onInput",
	"onChange"
], wi = ["value", "onChange"], Ti = ["value", "selected"], Ei = {
	key: 3,
	class: "sp-edit-check"
}, Di = ["checked", "onChange"], Oi = {
	key: 4,
	class: "sp-edit-rect",
	title: "x|y|w|h|rotate"
}, ki = [
	"value",
	"placeholder",
	"onInput",
	"onChange"
], Ai = ["value", "onChange"], ji = [
	"value",
	"placeholder",
	"onInput",
	"onChange"
], Mi = { class: "sp-edit-panel-foot" }, Ni = { class: "sp-edit-panel-hint" }, Pi = {
	key: 0,
	class: "sp-edit-panel-save"
}, Fi = { key: 1 }, Ii = /*@__PURE__*/ p({
	__name: "SpEditPanel",
	setup(t) {
		hi();
		let n = k(!1), i = null, a = k("right"), l = r(() => Z.value === "saving" ? "saving…" : Z.value === "saved" ? "saved" : Z.value === "error" ? "save failed" : ""), u = r(() => {
			let e = $.element;
			if (!e) return "properties";
			let t = e.tagName.toLowerCase(), n = e.className, r = e.getAttribute("id");
			return r ? `${t}#${r}` : n && typeof n == "string" && n.trim() ? `${t}.${String(n).split(/\s+/)[0]}` : t;
		});
		function d(e, t) {
			if (typeof e == "number") return e;
			let n = parseFloat(String(e));
			return Number.isNaN(n) ? t : n;
		}
		function f(e, t) {
			return e === !0 || e === "true" ? !0 : e === !1 || e === "false" ? !1 : t === !0 || t === "true";
		}
		function p(e) {
			let t = String(e ?? "").trim();
			return t[0] === "#" && (/^#[0-9a-fA-F]{3}$/.test(t) && (t = "#" + t.slice(1).split("").map((e) => e + e).join("")), /^#[0-9a-fA-F]{6}$/.test(t)) ? t : "#000000";
		}
		function m(e, t) {
			return h(e, t.target.value);
		}
		async function h(e, t) {
			if (e.value = t, n.value) {
				i = {
					c: e,
					value: t
				};
				return;
			}
			n.value = !0;
			try {
				await ii(e, t);
			} catch {} finally {
				if (n.value = !1, i) {
					let e = i;
					i = null, await h(e.c, e.value);
				}
			}
		}
		function g(e, t) {
			di(e.key, t.target.value);
		}
		function _(e, t) {
			let n = t.target.value;
			return h(e, parseFloat(n));
		}
		function v(e, t) {
			let n = t.target.value;
			return h(e, parseFloat(n));
		}
		function b(e, t) {
			return h(e, t.target.value);
		}
		function x(e, t) {
			return h(e, t.target.checked);
		}
		function w(e, t) {
			return h(e, t.target.value);
		}
		function T(e) {
			if (e.key === "Escape") {
				if (Pr.value) {
					Zr(), e.stopPropagation();
					return;
				}
				Ir.value && (zr(), e.stopPropagation());
			}
		}
		return C(() => {
			window.addEventListener("keydown", T, !0);
		}), S(() => {
			window.removeEventListener("keydown", T, !0);
		}), (t, n) => F(Pr) ? (E(), s("div", {
			key: 0,
			class: y(["sp-edit-panel", `sp-edit-panel-${a.value}`])
		}, [
			c("div", gi, [c("span", {
				class: "sp-edit-panel-title",
				title: F($).site.fn ?? ""
			}, M(u.value), 9, _i), c("button", {
				class: "sp-edit-panel-close",
				title: "Close properties (Esc)",
				onClick: n[0] ||= (e) => F(Zr)()
			}, "×")]),
			c("div", vi, [(E(!0), s(e, null, A(F($).controls, (t) => (E(), s("div", {
				key: t.key,
				class: y(["sp-edit-field", "sp-edit-field-" + t.kind])
			}, [c("label", yi, M(t.label ?? t.key), 1), c("div", bi, [t.kind === "range" ? (E(), s(e, { key: 0 }, [c("input", {
				type: "range",
				class: "sp-edit-range",
				min: t.min ?? 0,
				max: t.max ?? 100,
				step: t.step ?? 1,
				value: d(F(ui)(t), t.min ?? 0),
				onInput: (e) => g(t, e),
				onChange: (e) => _(t, e),
				onKeyup: (e) => _(t, e)
			}, null, 40, xi), c("input", {
				type: "number",
				class: "sp-edit-number",
				min: t.min ?? 0,
				max: t.max ?? 100,
				step: t.step ?? 1,
				value: d(F(ui)(t), t.min ?? 0),
				onInput: (e) => g(t, e),
				onChange: (e) => _(t, e)
			}, null, 40, Si)], 64)) : t.kind === "number" ? (E(), s("input", {
				key: 1,
				type: "number",
				class: "sp-edit-number",
				min: t.min,
				max: t.max,
				step: t.step ?? 1,
				value: d(F(ui)(t), t.min ?? 0),
				onInput: (e) => g(t, e),
				onChange: (e) => v(t, e)
			}, null, 40, Ci)) : t.kind === "select" ? (E(), s("select", {
				key: 2,
				class: "sp-edit-select",
				value: String(t.value ?? t.default ?? ""),
				onChange: (e) => b(t, e)
			}, [(E(!0), s(e, null, A(t.options ?? [], (e) => (E(), s("option", {
				key: String(e),
				value: String(e),
				selected: String(t.value) === String(e)
			}, M(String(e)), 9, Ti))), 128))], 40, wi)) : t.kind === "boolean" || t.kind === "checkbox" ? (E(), s("label", Ei, [c("input", {
				type: "checkbox",
				checked: f(t.value, t.default),
				onChange: (e) => x(t, e)
			}, null, 40, Di), c("span", null, M(f(t.value, t.default) ? "on" : "off"), 1)])) : t.kind === "rect" ? (E(), s("span", Oi, M(String(t.value ?? "")), 1)) : t.kind === "color" ? (E(), s(e, { key: 5 }, [c("input", {
				type: "text",
				class: "sp-edit-text",
				value: String(F(ui)(t) ?? ""),
				placeholder: t.placeholder ?? "#ffffff",
				onInput: (e) => g(t, e),
				onChange: (e) => w(t, e)
			}, null, 40, ki), c("input", {
				type: "color",
				class: "sp-edit-color",
				value: p(F(ui)(t)),
				onChange: (e) => m(t, e)
			}, null, 40, Ai)], 64)) : (E(), s("input", {
				key: 6,
				type: "text",
				class: "sp-edit-text",
				value: String(F(ui)(t) ?? ""),
				placeholder: t.placeholder ?? "",
				onInput: (e) => g(t, e),
				onChange: (e) => w(t, e)
			}, null, 40, ji))])], 2))), 128))]),
			c("div", Mi, [c("span", Ni, [l.value ? (E(), s("span", Pi, M(l.value), 1)) : (E(), s("span", Fi, "edits write back to source"))])])
		], 2)) : o("", !0);
	}
}), Li = (e, t) => {
	let n = e.__vccOpts || e;
	for (let [e, r] of t) n[e] = r;
	return n;
}, Ri = /*#__PURE__*/ Li(Ii, [["__scopeId", "data-v-966ea921"]]), zi = /* @__PURE__ */ new Map(), Bi = k(""), Vi = null;
function Hi(e) {
	Vi = e;
}
function Ui(e, t) {
	zi.set(e, t), Vi?.();
}
function Wi(e) {
	return zi.get(e) ?? null;
}
function Gi(e) {
	return e.replace(/^rbox="|"$/g, "");
}
function Ki(e) {
	let t = zi.get(e);
	if (!t) return null;
	let n = Gi(t).split("|");
	return n.length < 5 ? null : {
		x: parseFloat(n[0]) || 0,
		y: parseFloat(n[1]) || 0,
		w: n[2],
		h: n[3],
		rotate: parseFloat(n[4]) || 0
	};
}
function qi() {
	return RegExp(`<(${ot()})(\\s[^>]*)?(/?)>`, "gi");
}
function Ji(e, t) {
	let n = 0, r, i = qi();
	for (i.lastIndex = 0; (r = i.exec(e)) !== null;) {
		if (n === t) {
			if (r[1] !== "sp-drag") return null;
			let t = r.index, n = e.indexOf("</sp-drag>", t);
			return n === -1 ? null : {
				start: t,
				end: n,
				slice: e.slice(t, n)
			};
		}
		n++;
	}
	return null;
}
function Yi(e, t) {
	let n = Ji(e, t);
	if (!n) return null;
	let r = n.slice.match(/(?:^|\s)rbox="([^"]*)"/);
	return r ? r[1] : "";
}
function Xi(e, t, n) {
	let r = Ji(e, t);
	if (!r) return e;
	let i = Gi(n), a;
	if (/ rbox=/.test(r.slice)) {
		let t = /(<sp-drag\s[^>]*?\brbox=)"[^"]*"/i.exec(r.slice);
		if (!t) return e;
		a = r.slice.replace(t[0], `${t[1]}"${i}"`);
	} else {
		let t = /<sp-drag\b([^>]*?)(\/?\s*>)/i, n = t.exec(r.slice);
		if (!n) return e;
		a = r.slice.replace(t, `<sp-drag${n[1]} rbox="${i}"${n[2]}`);
	}
	return a === r.slice ? e : e.slice(0, r.start) + a + e.slice(r.end);
}
function Zi(e) {
	let t = e;
	for (let [e, n] of zi) {
		let r = Xi(t, e, n);
		r !== t && (t = r);
	}
	return t;
}
function Qi(e) {
	for (let t of Array.from(zi.keys())) {
		let n = zi.get(t);
		n != null && Gi(Yi(e, t) ?? "") === Gi(n) && zi.delete(t);
	}
	return Zi(e);
}
function $i() {
	return ce(Zi(Bi.value));
}
//#endregion
//#region src/components/SpStepManager.vue
var ea = /* @__PURE__ */ p({
	__name: "SpStepManager",
	setup(e) {
		let t = k(null), n = g("stepIndex", { value: 0 }), r = g("contentVersion", { value: 0 }), i = g("animInstances", /* @__PURE__ */ new Set()), a = -1;
		function o() {
			return t.value?.closest(".sp-slide") || t.value?.parentElement;
		}
		function c() {
			let e = o();
			if (!e) return n.value;
			let t = e.querySelector("[data-fixed-step]")?.getAttribute("data-fixed-step");
			return t == null ? n.value : parseInt(t);
		}
		function l(e, t) {
			let n = e.getAttribute("data-sp-step"), r = e.getAttribute("data-sp-step-from"), i = e.getAttribute("data-sp-step-to");
			return r === null ? n === null || t >= parseInt(n, 10) : t < parseInt(r, 10) ? !1 : i === null || t <= parseInt(i, 10);
		}
		function u(e) {
			let t = o();
			t && t.querySelectorAll("[data-sp-step], [data-sp-step-from], [data-sp-step-to], [data-sp-step-hide]").forEach((t) => {
				if (t.closest("[data-sp-animated]") !== null) return;
				let n = l(t, e);
				t.classList.toggle("sp-anim-shown", n), t.classList.toggle("sp-anim-hidden", !n), t.hasAttribute("data-sp-step-hide") && t.classList.toggle("sp-anim-only", !0);
				let r = t.getAttribute("data-sp-step-animation");
				r && t.classList.toggle(`sp-anim-preset-${r}`, !0);
			});
		}
		function d(e, t, n = !1) {
			let r = o();
			if (r) {
				u(e);
				for (let r of i) r.syncToStep(e, t), n && r.refresh(t);
				if (t) for (let e of r.getAnimations({ subtree: !0 })) try {
					let t = e.effect?.getComputedTiming(), n = t && t.iterations !== Infinity, i = e.effect?.target;
					n && i instanceof Element && i === r && (n = !1), n && i instanceof Element && i.closest(".sp-anim-protect") !== null && (n = !1), n && e.finish();
				} catch {}
				a = e;
			}
		}
		return C(() => {
			v(() => d(c(), !0));
		}), R(n, (e) => {
			let t = c();
			t !== a && d(t, Math.abs(t - a) > 1 || a < 0);
		}), R(r, () => {
			a = -1, v(() => d(c(), !0, !0));
		}), (e, n) => (E(), s("span", {
			ref_key: "rootEl",
			ref: t,
			style: { display: "none" }
		}, null, 512));
	}
});
//#endregion
//#region src/composables/rectGesture.ts
function ta(e) {
	return "touches" in e ? {
		clientX: e.touches[0].clientX,
		clientY: e.touches[0].clientY
	} : {
		clientX: e.clientX,
		clientY: e.clientY
	};
}
var na = (e) => Math.round(e), ra = (e) => Math.round(e / 20) * 20, ia = {
	e: ["w"],
	s: ["h"],
	w: ["x", "w"],
	n: ["y", "h"],
	ne: [
		"y",
		"h",
		"w"
	],
	nw: [
		"x",
		"y",
		"w",
		"h"
	],
	se: ["w", "h"],
	sw: [
		"x",
		"w",
		"h"
	]
}, aa = [
	"nw",
	"n",
	"ne",
	"e",
	"se",
	"s",
	"sw",
	"w"
];
function oa(e, t, n, r, i) {
	return `${Math.round(e)}|${Math.round(t)}|${typeof n == "number" ? Math.round(n) : n}|${typeof r == "number" ? Math.round(r) : r}|${Math.round(i * 10) / 10}`;
}
//#endregion
//#region src/components/CompRectOverlay.vue?vue&type=script&setup=true&lang.ts
var sa = ["data-rect-key", "data-rect-index"], ca = {
	key: 0,
	class: "sp-rect-overlay-ui"
}, la = ["onMousedown", "onTouchstart"], ua = 4, da = /*#__PURE__*/ Li(/* @__PURE__ */ p({
	__name: "CompRectOverlay",
	props: {
		host: {},
		rectKey: {},
		value: {},
		editableIndex: {},
		slide: {}
	},
	setup(t) {
		let n = t, i = k(null), a = k(!1), l = k(0), u = k(0), d = k("auto"), f = k("auto"), p = k(0), m = null;
		function h() {
			m = n.host.querySelector(`[data-rect="${n.rectKey}"]`);
		}
		let g = (e) => typeof e == "number" || /^\d+(\.\d+)?$/.test(e) ? e + "px" : e;
		function _() {
			m && (m.style.position = "absolute", m.style.left = g(l.value), m.style.top = g(u.value), m.style.width = g(d.value), m.style.height = g(f.value), m.style.transform = p.value ? `rotate(${p.value}deg)` : "");
		}
		function v(e) {
			if (typeof e == "number") return e;
			let t = parseFloat(e);
			return isNaN(t) ? 0 : t;
		}
		function b() {
			let e = n.value.split("|");
			l.value = v(e[0] ?? "0"), u.value = v(e[1] ?? "0"), d.value = /^\d+\.?\d*$/.test(e[2] ?? "") ? e[2] : "auto", f.value = /^\d+\.?\d*$/.test(e[3] ?? "") ? e[3] : "auto", p.value = v(e[4] ?? "0"), S = oa(l.value, u.value, d.value, f.value, p.value);
		}
		let S = "", T = null, D = r(() => `${n.slide}:${n.editableIndex}:${n.rectKey}`), O = !0;
		function ee() {
			if (oa(l.value, u.value, d.value, f.value, p.value) !== S && b(), T) {
				if (Lr.value === D.value) return;
				j();
			}
			a.value = !0, window.addEventListener("keydown", N), T ||= Rr(D.value, te);
		}
		function j() {
			a.value = !1, window.removeEventListener("keydown", N), T &&= (T(), null);
		}
		function te() {
			j();
		}
		R(Lr, (e) => {
			a.value && e !== D.value && j();
		});
		function M(e) {
			let t = e;
			if (!t || typeof t.closest != "function") return !1;
			if (t.closest(".sp-edit-panel")) return !0;
			let n = t.tagName;
			return n === "INPUT" || n === "TEXTAREA" || n === "SELECT" || t.isContentEditable;
		}
		function N(e) {
			if (!a.value || M(e.target)) return;
			let t = e.shiftKey ? 10 : 1;
			switch (e.key) {
				case "ArrowUp":
					e.preventDefault(), u.value -= t;
					break;
				case "ArrowDown":
					e.preventDefault(), u.value += t;
					break;
				case "ArrowLeft":
					e.preventDefault(), l.value -= t;
					break;
				case "ArrowRight":
					e.preventDefault(), l.value += t;
					break;
			}
			_();
		}
		function P(e = !1) {
			let t = oa(l.value, u.value, d.value, f.value, p.value);
			if (t === S) {
				e || te();
				return;
			}
			let r = Wr(n.host), i = {
				key: n.rectKey,
				kind: "rect",
				value: t,
				label: n.rectKey
			};
			ai(n.host, r, i, t).then(() => {
				S = t;
			}).catch((e) => {
				console.error(`rect "${n.rectKey}" edit failed:`, e), b();
			}).finally(() => {
				e || te();
			});
		}
		function I() {
			P(!0);
		}
		let L = !1, ne = 0, z = 0, B = 0, V = 0, re = !1;
		function U() {
			L && (L = !1, document.removeEventListener("mousemove", ae), document.removeEventListener("mouseup", U), document.removeEventListener("touchmove", ae), document.removeEventListener("touchend", U), re ? (re = !1, Xr(n.host)) : Pr.value && Xr(n.host), I());
		}
		function ie(e) {
			Y(), L = !0, O = !0, re = !0;
			let { clientX: t, clientY: n } = ta(e);
			ne = t, z = n, B = l.value, V = u.value, document.addEventListener("mousemove", ae), document.addEventListener("mouseup", U), document.addEventListener("touchmove", ae, { passive: !1 }), document.addEventListener("touchend", U);
		}
		function ae(e) {
			if (!L) return;
			e.preventDefault();
			let t = Kn(), { clientX: n, clientY: r } = ta(e), i = n - ne, a = r - z;
			if (O && Math.abs(i) < ua && Math.abs(a) < ua) return;
			O && (O = !1, re = !1, oe());
			let o = i / t, s = a / t;
			l.value = na(B + o), u.value = na(V + s), _();
		}
		function oe() {
			i.value && (d.value === "auto" && (d.value = i.value.offsetWidth || 200), f.value === "auto" && (f.value = i.value.offsetHeight || 100));
		}
		let se = r(() => ({
			position: "absolute",
			left: g(l.value),
			top: g(u.value),
			width: g(d.value),
			height: g(f.value),
			transform: p.value ? `rotate(${p.value}deg)` : void 0
		})), W = !1, ce = "", le = 0, G = 0, ue = 0, K = 0, q = 0, de = 0;
		function fe() {
			W && (W = !1, document.removeEventListener("mousemove", me), document.removeEventListener("mouseup", fe), document.removeEventListener("touchmove", me), document.removeEventListener("touchend", fe), I());
		}
		function pe(e, t) {
			if (!a.value) return;
			Y(), W = !0;
			let { clientX: n, clientY: r } = ta(e);
			ce = t, le = n, G = r, ue = l.value, K = u.value, q = v(d.value), de = v(f.value), document.addEventListener("mousemove", me), document.addEventListener("mouseup", fe), document.addEventListener("touchmove", me, { passive: !1 }), document.addEventListener("touchend", fe);
		}
		function me(e) {
			if (!W) return;
			e.preventDefault();
			let t = Kn(), { clientX: n, clientY: r } = ta(e), i = (n - le) / t, a = (r - G) / t, o = ue, s = K, c = q, p = de;
			switch (ce) {
				case "n":
					s = K + a, p = de - a;
					break;
				case "s":
					p = de + a;
					break;
				case "e":
					c = q + i;
					break;
				case "w":
					o = ue + i, c = q - i;
					break;
				case "ne":
					s = K + a, p = de - a, c = q + i;
					break;
				case "nw":
					o = ue + i, s = K + a, c = q - i, p = de - a;
					break;
				case "se":
					c = q + i, p = de + a;
					break;
				case "sw":
					o = ue + i, c = q - i, p = de + a;
					break;
			}
			if (c < 10 && (c = 10), p < 10 && (p = 10), e.shiftKey) for (let e of ia[ce]) e === "x" ? o = ra(o) : e === "y" ? s = ra(s) : e === "w" ? c = ra(c) : p = ra(p);
			l.value = na(o), u.value = na(s), d.value = na(c), f.value = na(p), _();
		}
		let he = !1, ge = 0, _e = 0, ve = 0, ye = 0;
		function be() {
			he && (he = !1, document.removeEventListener("mousemove", xe), document.removeEventListener("mouseup", be), document.removeEventListener("touchmove", xe), document.removeEventListener("touchend", be), I());
		}
		function J(e) {
			if (!a.value) return;
			Y(), he = !0;
			let t = i.value.getBoundingClientRect(), { clientX: n, clientY: r } = ta(e);
			ge = t.left + t.width / 2, _e = t.top + t.height / 2, ve = Math.atan2(r - _e, n - ge), ye = p.value, document.addEventListener("mousemove", xe), document.addEventListener("mouseup", be), document.addEventListener("touchmove", xe, { passive: !1 }), document.addEventListener("touchend", be);
		}
		function xe(e) {
			if (!he) return;
			e.preventDefault();
			let { clientX: t, clientY: n } = ta(e), r = Math.atan2(n - _e, t - ge) - ve, i = ye + 180 / Math.PI * r;
			e.shiftKey && (i = Math.round(i / 15) * 15), p.value = Math.round(i * 10) / 10, _();
		}
		function Y() {
			L = !1, W = !1, he = !1;
		}
		function Se(e) {
			e.preventDefault(), re = !0, ee(), ie(e);
		}
		function Ce(e) {
			e.preventDefault(), re = !0, ee(), ie(e);
		}
		return C(() => {
			b(), i.value && (h(), _());
		}), w(() => {
			te();
		}), (n, r) => (E(), s("div", {
			ref_key: "el",
			ref: i,
			class: y(["sp-rect-overlay", {
				"sp-rect-overlay-editing": a.value,
				"sp-rect-overlay-peek": !a.value
			}]),
			style: x(se.value),
			onMousedown: Se,
			onTouchstart: Ce,
			"data-rect-key": t.rectKey,
			"data-rect-index": t.editableIndex
		}, [a.value ? (E(), s("div", ca, [
			r[0] ||= c("div", { class: "sp-rect-overlay-border" }, null, -1),
			(E(!0), s(e, null, A(F(aa), (e) => (E(), s("div", {
				key: e,
				class: y(["sp-rect-overlay-handle", "sp-handle-" + e]),
				onMousedown: H((t) => pe(t, e), ["stop"]),
				onTouchstart: H((t) => pe(t, e), ["stop", "prevent"])
			}, null, 42, la))), 128)),
			r[1] ||= c("div", { class: "sp-rect-overlay-rotate-line" }, null, -1),
			c("div", {
				class: "sp-rect-overlay-rotate-handle",
				onMousedown: H(J, ["stop"]),
				onTouchstart: H(J, ["stop", "prevent"])
			}, null, 32)
		])) : o("", !0)], 46, sa));
	}
}), [["__scopeId", "data-v-d15c148a"]]), fa = /*#__PURE__*/ Li(/* @__PURE__ */ p({
	__name: "ComponentEditLayer",
	setup(t) {
		let n = Rn(), i = k(null), o = k([]), c = 0, l = r(() => G.editMode && n.navMode === "authoring"), u = g("slideNum", k(void 0));
		function d(e) {
			let t = e.getAttribute("editable-index") ?? e.getAttribute(":editable-index"), n = t != null && t !== "" ? parseInt(t, 10) : NaN;
			return Number.isNaN(n) ? -1 : n;
		}
		function f() {
			if (!l.value) {
				o.value = [];
				return;
			}
			let e = i.value?.closest(".sp-slide-current");
			if (!e) {
				o.value = [];
				return;
			}
			let t = [];
			ut((n) => {
				if (!(n instanceof HTMLElement) || !n.isConnected || !e.contains(n)) return;
				let r = rt(n);
				if (!r) return;
				let i = d(n), a = typeof u.value == "number" ? u.value : -1;
				for (let [e, o] of Object.entries(r)) {
					if ((o ?? {}).kind !== "rect") continue;
					let r = dt(n, e);
					typeof r == "string" && t.push({
						uid: c++,
						host: n,
						key: e,
						value: r,
						index: i,
						slide: a
					});
				}
			});
			let n = new Map(o.value.map((e) => [`${e.host}::${e.key}`, e]));
			for (let e of t) {
				let t = n.get(`${e.host}::${e.key}`);
				t && (e.uid = t.uid);
			}
			o.value = t;
		}
		let p = null, m = null;
		function h() {
			l.value && (m && clearTimeout(m), m = setTimeout(() => {
				m = null, f();
			}, 60));
		}
		return R(l, (e) => {
			e ? f() : o.value = [];
		}), C(() => {
			f();
			let e = i.value?.closest(".sp-slide");
			e && (p = new MutationObserver(() => h()), p.observe(e, {
				childList: !0,
				subtree: !0
			}));
		}), S(() => {
			m && clearTimeout(m), p?.disconnect();
		}), (t, n) => (E(), s("div", {
			ref_key: "root",
			ref: i,
			class: "sp-comp-edit-layer"
		}, [(E(!0), s(e, null, A(o.value, (e) => (E(), a(da, {
			key: e.uid,
			host: e.host,
			"rect-key": e.key,
			value: e.value,
			"editable-index": e.index,
			slide: e.slide
		}, null, 8, [
			"host",
			"rect-key",
			"value",
			"editable-index",
			"slide"
		]))), 128))], 512));
	}
}), [["__scopeId", "data-v-35b544a4"]]), pa = /* @__PURE__ */ p({
	__name: "SpSlide",
	props: {
		slide: {},
		html: {},
		components: {},
		fixedStep: {}
	},
	setup(e) {
		let t = e, n = r(() => {
			let e = ["sp-slide"];
			return t.slide && e.push(`sp-slide-${t.slide.num}`), t.slide?.class && e.push(t.slide.class), e;
		});
		D("slideNum", r(() => t.slide?.num)), D("animInstances", /* @__PURE__ */ new Set());
		let i = te(null);
		return R(() => [t.html, t.fixedStep], ([e, n]) => {
			if (!e) {
				i.value = null;
				return;
			}
			let r = n === void 0 ? "" : ` data-fixed-step="${n}"`, a = {
				"sp-step-manager": ea,
				...t.components
			};
			i.value = p({
				template: `<div${r}>${e}<sp-step-manager /></div>`,
				components: a
			});
		}, { immediate: !0 }), (e, t) => (E(), s("div", { class: y(n.value) }, [(E(), a(j(i.value))), d(fa)], 2));
	}
}), ma = { class: "sp-dev-pane" }, ha = { class: "sp-dev-header" }, ga = { class: "sp-dev-section" }, _a = {
	key: 0,
	class: "sp-dev-empty"
}, va = {
	key: 1,
	class: "sp-dev-table"
}, ya = ["title"], ba = { class: "sp-dev-num" }, xa = { class: "sp-dev-num" }, Sa = ["onClick"], Ca = ["disabled"], wa = { class: "sp-dev-section" }, Ta = ["title"], Ea = { class: "sp-dev-section sp-dev-config" }, Da = { class: "sp-dev-config-fields" }, Oa = { class: "sp-dev-config-label" }, ka = {
	key: 0,
	class: "sp-dev-choice-group"
}, Aa = ["onClick"], ja = ["checked", "onChange"], Ma = [
	"min",
	"max",
	"step",
	"value",
	"onInput"
], Na = ["value", "onInput"], Pa = /* @__PURE__ */ p({
	__name: "SpDevPane",
	props: {
		visible: { type: Boolean },
		exportFn: { type: Function }
	},
	emits: ["close"],
	setup(n, { emit: i }) {
		let l = Rn(), d = r(() => {
			let e = {};
			for (let t of Object.keys(l)) e[t] = l[t];
			return JSON.stringify(e, null, 1);
		}), f = {
			navLocked: {
				key: "navLocked",
				type: "boolean"
			},
			navMode: {
				key: "navMode",
				type: "choice",
				choices: ["present", "authoring"]
			},
			overviewScale: {
				key: "overviewScale",
				type: "number",
				min: .05,
				max: .5,
				step: .01
			},
			proMode: {
				key: "proMode",
				type: "boolean"
			},
			logSteps: {
				key: "logSteps",
				type: "boolean"
			},
			darkMode: {
				key: "darkMode",
				type: "choice",
				choices: [
					"light",
					"auto",
					"dark"
				]
			}
		}, p = r(() => Object.keys(l).filter((e) => e !== "proMode" || l.proMode).map((e) => f[e] ?? {
			key: e,
			type: "string"
		})), m = g("liveUpdatesCount", k(0)), h = k(0), _ = null, v = r(() => {
			let e = h.value / 9;
			return e >= 1 ? "done" : e > .66 ? "warm" : e > .33 ? "mid" : "cool";
		});
		function b() {
			if (h.value++, _ && clearTimeout(_), h.value >= 9) {
				l.proMode = !0, _ = setTimeout(() => {
					h.value = 0;
				}, 1200);
				return;
			}
			_ = setTimeout(() => {
				h.value = 0;
			}, 2e3);
		}
		let x = n, S = k(Ge()), T = null;
		function D() {
			O(), T = setInterval(() => {
				S.value = Ge();
			}, 1e3);
		}
		function O() {
			T !== null && (clearInterval(T), T = null);
		}
		R(() => x.visible, (e) => {
			e ? (S.value = Ge(), D()) : O();
		}), C(() => {
			x.visible && D();
		}), w(O);
		function ee() {
			Je(), S.value = Ge();
		}
		function j(e) {
			X(e), S.value = Ge();
		}
		function te() {
			x.exportFn?.();
		}
		function N() {
			zn();
		}
		function P(e) {
			return e < 1024 ? e + " B" : e < 1024 * 1024 ? (e / 1024).toFixed(1) + " KB" : (e / (1024 * 1024)).toFixed(1) + " MB";
		}
		function I(e) {
			if (!e) return "—";
			let t = new Date(e);
			return t.toLocaleTimeString() + " " + t.toLocaleDateString();
		}
		return (r, i) => (E(), a(t, { to: "body" }, [n.visible ? (E(), s("div", {
			key: 0,
			class: "sp-dev-overlay",
			onClick: i[1] ||= H((e) => r.$emit("close"), ["self"])
		}, [c("div", ma, [
			c("div", ha, [c("h2", { onClick: b }, [i[2] ||= u(" Dev Tools ", -1), h.value > 0 ? (E(), s("span", {
				key: 0,
				class: y(["sp-dev-title-clicks", v.value])
			}, M(h.value) + "/9", 3)) : o("", !0)]), c("button", {
				class: "sp-dev-close",
				onClick: i[0] ||= (e) => r.$emit("close"),
				"aria-label": "Close"
			}, "×")]),
			c("section", ga, [
				c("h3", null, "Live Updates (" + M(F(m)) + ")", 1),
				c("h3", null, "Resources (" + M(S.value.length) + " entries)", 1),
				S.value.length === 0 ? (E(), s("div", _a, "No cached resources")) : (E(), s("table", va, [i[3] ||= c("thead", null, [c("tr", null, [
					c("th", null, "Path"),
					c("th", null, "Size"),
					c("th", null, "Fetched"),
					c("th", null, "Type"),
					c("th")
				])], -1), c("tbody", null, [(E(!0), s(e, null, A(S.value, (e) => (E(), s("tr", { key: e.path + e.type }, [
					c("td", {
						class: "sp-dev-path",
						title: e.path
					}, M(e.path), 9, ya),
					c("td", ba, M(P(e.size)), 1),
					c("td", xa, M(I(e.timestamp)), 1),
					c("td", null, M(e.type), 1),
					c("td", null, [c("button", {
						class: "sp-dev-del",
						onClick: (t) => j(e.path),
						title: "Remove entry"
					}, "×", 8, Sa)])
				]))), 128))])])),
				c("button", {
					class: "sp-dev-btn",
					onClick: ee,
					disabled: S.value.length === 0
				}, " Clear Resources ", 8, Ca)
			]),
			c("section", wa, [
				i[4] ||= c("h3", null, "Actions", -1),
				c("button", {
					class: "sp-dev-btn",
					onClick: te
				}, "Export Standalone"),
				c("button", {
					class: "sp-dev-btn",
					onClick: N,
					title: d.value
				}, "Clear localStorage Keys", 8, Ta)
			]),
			c("details", Ea, [i[5] ||= c("summary", null, [c("h3", null, "Config")], -1), c("div", Da, [(E(!0), s(e, null, A(p.value, (t) => (E(), s("label", {
				key: t.key,
				class: "sp-dev-config-field"
			}, [c("span", Oa, M(t.key), 1), t.type === "choice" ? (E(), s("span", ka, [(E(!0), s(e, null, A(t.choices, (e) => (E(), s("button", {
				key: e,
				class: y(["sp-dev-choice-btn", { active: F(l)[t.key] === e }]),
				onClick: (n) => F(l)[t.key] = e
			}, M(e), 11, Aa))), 128))])) : t.type === "boolean" ? (E(), s("input", {
				key: 1,
				type: "checkbox",
				checked: !!F(l)[t.key],
				onChange: (e) => F(l)[t.key] = e.target.checked
			}, null, 40, ja)) : t.type === "number" ? (E(), s("input", {
				key: 2,
				type: "range",
				min: t.min ?? 0,
				max: t.max ?? 1,
				step: t.step ?? .01,
				value: F(l)[t.key],
				onInput: (e) => F(l)[t.key] = parseFloat(e.target.value)
			}, null, 40, Ma)) : (E(), s("input", {
				key: 3,
				type: "text",
				value: F(l)[t.key],
				onInput: (e) => F(l)[t.key] = e.target.value
			}, null, 40, Na))]))), 128))])]),
			i[6] ||= c("footer", { class: "sp-dev-footer" }, [c("small", null, "toolbar ◆ to open")], -1)
		])])) : o("", !0)]));
	}
});
//#endregion
//#region src/composables/useElementScale.ts
function Fa(e, t, n) {
	let i = k(0), a = k(0), o = null;
	function s() {
		let t = e.value;
		t && (i.value = t.clientWidth, a.value = t.clientHeight);
	}
	let c = r(() => {
		if (!i.value || !a.value) return 1;
		let e = Math.min(i.value / t, a.value / n);
		return Math.min(e, 1);
	}), l = r(() => {
		let e = c.value;
		return {
			transform: `scale(${e}) translate(${(i.value - t * e) / (2 * e)}px, ${(a.value - n * e) / (2 * e)}px)`,
			transformOrigin: "top left",
			width: t + "px",
			height: n + "px"
		};
	});
	return C(() => {
		s(), e.value && (o = new ResizeObserver(() => {
			s();
		}), o.observe(e.value));
	}), w(() => {
		o?.disconnect();
	}), { transformStyle: l };
}
//#endregion
//#region src/components/SpPresenterView.vue?vue&type=script&setup=true&lang.ts
var Ia = { class: "sp-presenter-main" }, La = { class: "sp-presenter-sidebar" }, Ra = { class: "sp-presenter-info" }, za = { class: "sp-presenter-num" }, Ba = { class: "sp-presenter-progress" }, Va = ["title"], Ha = { class: "sp-presenter-clock-time" }, Ua = {
	key: 0,
	class: "sp-presenter-clock-feedback"
}, Wa = { class: "sp-presenter-notes" }, Ga = ["innerHTML"], Ka = "sp-presentation-clock", qa = "sp-presentation-log", Ja = /* @__PURE__ */ p({
	__name: "SpPresenterView",
	props: {
		current: {},
		currentIndex: {},
		total: {},
		activeHtml: {},
		progressPercent: {},
		blackout: { type: Boolean },
		exitBlackout: { type: Function },
		components: {},
		designWidth: {},
		designHeight: {},
		config: {},
		slides: {}
	},
	setup(e) {
		let t = e, n = g("stepIndex"), i = k(null), l = k(null), { transformStyle: d } = Fa(i, t.designWidth, t.designHeight), { transformStyle: f } = Fa(l, t.designWidth, t.designHeight), p = k(280), m = !1;
		function h(e) {
			m = !0, document.addEventListener("mousemove", _), document.addEventListener("mouseup", v), e.preventDefault();
		}
		function _(e) {
			if (!m) return;
			let t = window.innerWidth - e.clientX;
			p.value = Math.max(160, Math.min(600, t));
		}
		function v() {
			m = !1, document.removeEventListener("mousemove", _), document.removeEventListener("mouseup", v);
		}
		let y = r(() => ({ gridTemplateColumns: `1fr 6px ${p.value}px` })), b = k(260), S = !1;
		function T(e) {
			S = !0, document.addEventListener("mousemove", D), document.addEventListener("mouseup", O), e.preventDefault();
		}
		function D(e) {
			if (!S) return;
			let t = window.innerHeight - e.clientY;
			b.value = Math.max(120, Math.min(600, t));
		}
		function O() {
			S = !1, document.removeEventListener("mousemove", D), document.removeEventListener("mouseup", O);
		}
		let A = r(() => {
			let e = t.current;
			return e?.notes ? e.notes : "No notes";
		}), ee = r(() => t.currentIndex >= t.total - 1 ? null : t.slides[t.currentIndex + 1] ?? null), j = r(() => ln(ee.value)), te = r(() => j.value?.html ?? ""), N = r(() => j.value?.steps ?? 0);
		function P() {
			try {
				let e = localStorage.getItem(Ka);
				return e ? JSON.parse(e) : Date.now();
			} catch {
				return Date.now();
			}
		}
		function I() {
			try {
				localStorage.setItem(Ka, JSON.stringify(B.value));
			} catch {}
		}
		function L() {
			try {
				let e = localStorage.getItem(qa);
				return e ? JSON.parse(e) : [];
			} catch {
				return [];
			}
		}
		function ne() {
			try {
				localStorage.setItem(qa, JSON.stringify(z.value));
			} catch {}
		}
		let z = k(L()), B = k(P()), V = k(Date.now()), H = null, re = r(() => {
			let e = Math.floor((V.value - B.value) / 1e3), t = Math.floor(e / 60), n = e % 60;
			return `${String(t).padStart(2, "0")}:${String(n).padStart(2, "0")}`;
		}), U = r(() => {
			let e = z.value.length;
			return e ? `${e} entries logged` : "";
		});
		function ie(e) {
			let n = t.slides[e];
			if (!n) return;
			let r;
			if (n.html) {
				let e = document.createElement("div");
				e.innerHTML = n.html, r = e.querySelector("h1,h2,h3")?.textContent?.trim() || void 0;
			}
			let i = Math.floor((Date.now() - B.value) / 1e3);
			z.value.push({
				slide: e + 1,
				elapsed: i,
				heading: r
			}), ne();
		}
		function ae(e, t) {
			let n = Math.floor((Date.now() - B.value) / 1e3);
			z.value.push({
				slide: e + 1,
				elapsed: n,
				step: t + 1
			}), ne();
		}
		function oe() {
			confirm("Reset timer and clear slide log?") && (B.value = Date.now(), V.value = Date.now(), z.value = [], I(), ne(), le("Reset"));
		}
		function se() {
			let e = new Date(B.value).toLocaleString(), t = ["slide,elapsed_sec,heading"];
			t.push(`0,0,"Started: ${e}"`);
			for (let e of z.value) {
				let n = e.heading ? `"${e.heading.replace(/"/g, "\"\"")}"` : "", r = e.step === void 0 ? String(e.slide) : `${e.slide}.${String(e.step).padStart(2, "0")}`;
				t.push(`${r},${e.elapsed},${n}`);
			}
			let n = t.join("\n");
			navigator.clipboard.writeText(n).catch(() => {});
			let r = new Blob([n], { type: "text/csv;charset=utf-8;" }), i = URL.createObjectURL(r), a = document.createElement("a");
			a.href = i, a.download = `slides-log-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.csv`, a.click(), URL.revokeObjectURL(i), le("Copied + Downloaded");
		}
		let W = k(""), ce = null;
		function le(e) {
			W.value = e, ce && clearTimeout(ce), ce = setTimeout(() => {
				W.value = "";
			}, 1500);
		}
		return R(() => [n.value, t.currentIndex], ([e, n], [r, i]) => {
			e === r ? t.config.logSteps && n !== i && ae(e, n) : ie(e);
		}), C(() => {
			B.value = P(), I(), V.value = Date.now(), H = setInterval(() => {
				V.value = Date.now();
			}, 1e3), ie(t.currentIndex);
		}), w(() => {
			H && clearInterval(H), v(), O();
		}), (t, n) => (E(), s("div", {
			class: "sp-presenter-layout",
			style: x(y.value)
		}, [
			c("div", Ia, [
				c("div", {
					class: "sp-presenter-preview",
					ref_key: "previewContainerEl",
					ref: i
				}, [c("div", {
					style: x(F(d)),
					class: "sp-slide-scaler"
				}, [e.current ? (E(), a(pa, {
					key: e.currentIndex,
					slide: e.current,
					html: e.activeHtml,
					components: e.components
				}, null, 8, [
					"slide",
					"html",
					"components"
				])) : o("", !0)], 4)], 512),
				c("div", {
					class: "sp-presenter-vdivider",
					onMousedown: T
				}, null, 32),
				c("div", {
					class: "sp-presenter-next",
					style: x({ height: b.value + "px" })
				}, [n[1] ||= c("div", { class: "sp-presenter-next-label" }, "Next", -1), c("div", {
					class: "sp-presenter-next-slide-wrap",
					ref_key: "nextContainerEl",
					ref: l
				}, [c("div", {
					style: x(F(f)),
					class: "sp-slide-scaler"
				}, [ee.value ? (E(), a(pa, {
					key: "next-" + (e.currentIndex + 1),
					slide: ee.value,
					html: te.value,
					fixedStep: N.value - 1,
					components: e.components
				}, null, 8, [
					"slide",
					"html",
					"fixedStep",
					"components"
				])) : o("", !0)], 4)], 512)], 4)
			]),
			c("div", {
				class: "sp-presenter-divider",
				onMousedown: h
			}, null, 32),
			c("div", La, [c("div", Ra, [
				c("div", za, [u(M(e.currentIndex + 1) + " ", 1), c("small", null, "/ " + M(e.total), 1)]),
				c("div", Ba, [c("div", {
					class: "sp-presenter-progress-bar",
					style: x({ width: e.progressPercent + "%" })
				}, null, 4)]),
				c("div", {
					class: "sp-presenter-clock",
					title: U.value
				}, [
					c("span", Ha, M(re.value), 1),
					W.value ? (E(), s("span", Ua, M(W.value), 1)) : o("", !0),
					c("span", { class: "sp-presenter-clock-actions" }, [c("button", {
						class: "sp-presenter-clock-btn",
						title: "Export log (CSV)",
						onClick: se
					}, "⬇"), c("button", {
						class: "sp-presenter-clock-btn",
						title: "Reset timer",
						onClick: oe
					}, "↺")])
				], 8, Va),
				e.blackout ? (E(), s("div", {
					key: 0,
					class: "sp-presenter-blackout-badge",
					onClick: n[0] ||= (...t) => e.exitBlackout && e.exitBlackout(...t)
				}, "BLACKED OUT")) : o("", !0)
			]), c("div", Wa, [n[2] ||= c("h3", null, "Speaker Notes", -1), c("div", {
				class: "sp-presenter-notes-content",
				innerHTML: A.value
			}, null, 8, Ga)])])
		], 4));
	}
}), Ya = { class: "sp-overview-thumb-num" }, Xa = /* @__PURE__ */ p({
	__name: "SpPrintView",
	props: {
		steps: { type: Boolean },
		components: {},
		designWidth: {},
		designHeight: {},
		config: {},
		slides: {},
		currentIndex: { default: 0 },
		stepIndex: { default: 0 }
	},
	setup(t) {
		let n = t, i = r(() => n.slides.map((e) => ln(e))), o = r(() => ({
			width: `${n.designWidth}px`,
			height: `${n.designHeight}px`
		})), u = r(() => `
@page {
  size: ${n.designWidth}px ${n.designHeight}px;
}
`), f = r(() => i.value.map((e) => Math.max(1, Math.floor(e.steps)))), p = r(() => {
			let e = [], t = 0;
			for (let n of f.value) e.push(t), t += n;
			return e;
		}), m = r(() => {
			if (n.slides.length === 0) return 0;
			let e = Math.min(Math.max(n.currentIndex, 0), n.slides.length - 1);
			if (!n.steps) return e;
			let t = Math.min(Math.max(n.stepIndex, 0), f.value[e] - 1);
			return p.value[e] + t;
		}), h = r(() => n.steps ? n.slides.flatMap((e, t) => {
			let n = f.value[t];
			return [...Array(n).keys()].map((n) => ({
				step: n,
				slide: e,
				slideI: t,
				html: i.value[t].html
			}));
		}) : n.slides.map((e, t) => ({
			slide: e,
			slideI: t,
			html: i.value[t].html,
			step: i.value[t].steps - 1
		}))), g = k(null), _ = k(!1);
		function y(e) {
			g.value?.querySelectorAll(".sp-print-wrapper").item(e)?.scrollIntoView({ block: "start" });
		}
		return R(m, (e, t) => {
			!_.value || e === t || v(() => y(e));
		}), C(() => {
			_.value = !0;
		}), (n, r) => (E(), s("div", {
			class: "sp-print",
			ref_key: "printRootEl",
			ref: g
		}, [
			r[0] ||= l("<div class=\"sp-print-helper-container\"><div class=\"sp-print-helper\"><p>To export as PDF:</p><ul><li><kbd>Ctrl</kbd> + <kbd>P</kbd> (open the print dialog)</li><li>Select &quot;Save as/to PDF&quot; (or similar)</li><li>Select &quot;Margins&quot; as &quot;None&quot;</li><li><input type=\"checkbox\" checked disabled> Check &quot;Print backgrounds&quot; </li><li><input type=\"checkbox\" disabled> Uncheck &quot;Print headers and footers&quot; </li><li>Click &quot;Save&quot;</li></ul><p><label>Dismiss this dialog! (reload to get back)<input type=\"checkbox\"></label></p></div></div>", 1),
			(E(!0), s(e, null, A(h.value, ({ slide: e, slideI: n, html: r, step: i }, a) => (E(), s("div", {
				key: a,
				class: "sp-print-wrapper",
				style: x(o.value)
			}, [d(pa, {
				slide: e,
				style: x(o.value),
				html: r,
				fixedStep: i,
				components: t.components
			}, null, 8, [
				"slide",
				"style",
				"html",
				"fixedStep",
				"components"
			]), c("div", Ya, M(n + 1), 1)], 4))), 128)),
			(E(), a(j("style"), { innerHTML: u.value }, null, 8, ["innerHTML"]))
		], 512));
	}
}), Za = { class: "sp-overview-grid" }, Qa = ["onClick"], $a = { class: "sp-overview-thumb-stage" }, eo = { class: "sp-overview-thumb-num" }, to = /* @__PURE__ */ p({
	__name: "SpOverview",
	props: {
		slides: {},
		currentIndex: {},
		slideHeadingLevels: {},
		overviewThumbStyle: {},
		overviewSlideStyle: {},
		components: {}
	},
	emits: ["close", "select"],
	setup(t) {
		let n = t, i = r(() => n.slides.map((e) => ln(e)));
		return (n, r) => (E(), s("div", {
			class: "sp-overview",
			onClick: r[0] ||= H((e) => n.$emit("close"), ["self"])
		}, [c("div", Za, [(E(!0), s(e, null, A(t.slides, (e, r) => (E(), s("div", {
			key: r,
			class: y(["sp-overview-thumb", {
				active: r === t.currentIndex,
				"sp-overview-h1": t.slideHeadingLevels[r] === 1,
				"sp-overview-h2": t.slideHeadingLevels[r] === 2,
				"sp-overview-h3": t.slideHeadingLevels[r] === 3
			}]),
			style: x(t.overviewThumbStyle),
			onClick: (e) => n.$emit("select", r)
		}, [c("div", $a, [c("div", { style: x(t.overviewSlideStyle) }, [d(pa, {
			slide: e,
			html: i.value[r].html,
			fixedStep: i.value[r].steps - 1,
			components: t.components
		}, null, 8, [
			"slide",
			"html",
			"fixedStep",
			"components"
		])], 4)]), c("div", eo, M(r + 1), 1)], 14, Qa))), 128))])]));
	}
}), no = { class: "sp-go-prompt-box" }, ro = ["onKeydown"], io = {
	key: 0,
	class: "sp-go-results"
}, ao = ["onClick", "onMouseenter"], oo = { class: "sp-go-result-thumb" }, so = { class: "sp-go-result-text" }, co = { class: "sp-go-result-num" }, lo = ["innerHTML"], uo = {
	key: 1,
	class: "sp-go-no-results"
}, fo = /* @__PURE__ */ p({
	__name: "SpGoPrompt",
	props: {
		slides: {},
		designWidth: {},
		designHeight: {},
		components: {},
		total: {}
	},
	emits: ["close", "select"],
	setup(t, { emit: n }) {
		let i = t, a = n, l = r(() => i.slides.map((e) => ln(e))), u = k(""), f = k(0), p = k(null), m = r(() => i.slides.map((e, t) => {
			let n = document.createElement("div");
			n.innerHTML = e.html;
			let r = [];
			return n.querySelectorAll("h1,h2,h3").forEach((e) => {
				let t = e.textContent?.trim();
				t && r.push(t);
			}), {
				index: t,
				texts: r
			};
		})), h = r(() => {
			let e = u.value.trim().toLowerCase();
			if (!e || /^\d+$/.test(e)) return [];
			let t = [];
			for (let n of m.value) {
				let r = [];
				for (let t of n.texts) t.toLowerCase().includes(e) && r.push(t);
				r.length && t.push({
					index: n.index,
					matches: r
				});
			}
			return t;
		});
		R(h, () => {
			f.value = 0;
		});
		let g = r(() => ({
			transform: `scale(${210 / i.designWidth})`,
			transformOrigin: "top left",
			width: i.designWidth + "px",
			height: i.designHeight + "px"
		}));
		function _(e) {
			let t = u.value.trim();
			if (!t) return b(e);
			let n = e.toLowerCase(), r = t.toLowerCase(), i = [], a = 0;
			for (; a < e.length;) {
				let o = n.indexOf(r, a);
				if (o === -1) {
					i.push(b(e.slice(a)));
					break;
				}
				i.push(b(e.slice(a, o))), i.push("<mark>" + b(e.slice(o, o + t.length)) + "</mark>"), a = o + t.length;
			}
			return i.join("");
		}
		function b(e) {
			return e.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
		}
		function S() {
			f.value < h.value.length - 1 && f.value++;
		}
		function w() {
			f.value > 0 && f.value--;
		}
		function T() {
			let e = u.value.trim();
			if (e) {
				if (/^\d+$/.test(e)) {
					let t = parseInt(e, 10);
					t >= 1 && t <= i.total && a("select", t - 1);
					return;
				}
				if (h.value.length > 0) {
					let e = h.value[f.value]?.index ?? h.value[0].index;
					a("select", e);
				}
			}
		}
		function D(e) {
			a("select", e);
		}
		return C(() => {
			v(() => p.value?.focus());
		}), (n, r) => (E(), s("div", {
			class: "sp-go-prompt",
			onClick: r[2] ||= H((e) => n.$emit("close"), ["self"])
		}, [c("div", no, [B(c("input", {
			ref_key: "goPromptInput",
			ref: p,
			"onUpdate:modelValue": r[0] ||= (e) => u.value = e,
			class: "sp-go-prompt-input",
			placeholder: "slide number or search text…",
			onKeydown: [
				V(T, ["enter"]),
				r[1] ||= V((e) => n.$emit("close"), ["escape"]),
				V(H(S, ["prevent"]), ["down"]),
				V(H(w, ["prevent"]), ["up"])
			]
		}, null, 40, ro), [[L, u.value]]), h.value.length ? (E(), s("div", io, [(E(!0), s(e, null, A(h.value, (n, r) => (E(), s("div", {
			key: n.index,
			class: y(["sp-go-result", { focused: r === f.value }]),
			onClick: (e) => D(n.index),
			onMouseenter: (e) => f.value = r
		}, [c("div", oo, [c("div", { style: x(g.value) }, [d(pa, {
			slide: t.slides[n.index],
			html: l.value[n.index].html,
			components: t.components
		}, null, 8, [
			"slide",
			"html",
			"components"
		])], 4)]), c("div", so, [c("div", co, "Slide " + M(n.index + 1), 1), (E(!0), s(e, null, A(n.matches, (e, t) => (E(), s("div", {
			key: t,
			class: "sp-go-result-heading",
			innerHTML: _(e)
		}, null, 8, lo))), 128))])], 42, ao))), 128))])) : u.value && !/^\d*$/.test(u.value) ? (E(), s("div", uo, " No slides match \"" + M(u.value) + "\" ", 1)) : o("", !0)])]));
	}
});
//#endregion
//#region src/export.ts
function po(e) {
	return /<\/script/i.test(e) ? (console.warn("[slides-purryst] export: content contains a literal \"<\/script\"; escaping it."), e.replace(/<\/script/gi, "&lt;/script")) : e;
}
async function mo() {
	let e = Se();
	if (e.length === 0) throw Error("Export failed: no sp-content fragments found");
	let t = e.join("\n").trim();
	t = Jt(t);
	let n = document.createElement("div");
	n.innerHTML = t, n.querySelectorAll("img[src]").forEach((e) => {
		let t = e.getAttribute("src");
		if (!t || t.startsWith("data:") || t.startsWith("blob:")) return;
		let n = document.createElement("sp-img");
		n.setAttribute("src", t), e.replaceWith(n);
	}), t = n.innerHTML;
	let r = [], i = document.querySelectorAll("link[rel=\"stylesheet\"]");
	for (let e of i) {
		let t = e.getAttribute("href");
		if (t && !t.includes("slides-purryst")) try {
			let e = await fetch(new URL(t, window.location.href).href);
			e.ok && r.push(await e.text());
		} catch {}
	}
	document.querySelectorAll("head style").forEach((e) => {
		K.has(e) || e.hasAttribute("data-vite-dev-id") || r.push(e.textContent ?? "");
	});
	let a = We().map((e) => `<script type="text/html" data-sp-resource="${e.key}" data-sp-resource-kind="${e.kind}">\n${po(e.value)}\n<\/script>`).join("\n"), o = Array.from(document.querySelectorAll("script.sp-chunklets")).map((e) => e.outerHTML).join("\n"), s = Array.from(document.querySelectorAll("script.sp-config")).map((e) => e.outerHTML).join("\n"), c = Oe()?.outerHTML ?? "", l = Array.from(document.querySelectorAll("script[data-sp-components]")).map((e) => e.outerHTML).join("\n"), u = Array.from(document.querySelectorAll("script.sp-plugins")).map((e) => e.outerHTML).join("\n"), d = {};
	for (let [e, t] of Object.entries(ue)) t != null && (d[e] = t);
	let f = JSON.stringify(d, null, 2).replace(/"([^"]+)":/g, "$1:"), p = Array.from(document.documentElement.classList).find((e) => e.startsWith("theme-")) ?? "", m = `<!DOCTYPE html>
<html lang="en"${p ? ` class="${p}"` : ""}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Presentation</title>
${r.length ? `<style>\n${r.join("\n")}\n</style>` : ""}
</head>
<body>
<div id="app"></div>
<script type="text/html" class="sp-content">
${po(t)}
<\/script>
${o}
${s}
${a}
${l}
${u}
${c}
<script src="./slides-purryst.bundle.js"><\/script>
<script>
(async () => { await SlidesPurryst.createSlidesPurryst(${f}) })()
<\/script>
</body>
</html>`, h = new Blob([m], { type: "text/html" }), g = URL.createObjectURL(h), _ = document.createElement("a");
	_.href = g, _.download = "presentation-standalone.html", document.body.appendChild(_), _.click(), document.body.removeChild(_), URL.revokeObjectURL(g);
}
//#endregion
//#region src/composables/useCodeHighlight.ts
var ho = null, go = null;
async function _o() {
	if (!ho) return go || (go = (async () => {
		try {
			let { createHighlighter: e } = await import("shiki");
			ho = await e({
				langs: [
					"ts",
					"js",
					"tsx",
					"jsx",
					"html",
					"css",
					"json",
					"bash",
					"sh",
					"python",
					"rust",
					"go",
					"vue"
				],
				themes: ["dark-plus", "material-theme"]
			});
		} catch {
			ho = null;
		}
	})(), go);
}
function vo(e) {
	for (let t of e.classList) {
		if (t.startsWith("language-")) return t.slice(9);
		if (t.startsWith("lang-")) return t.slice(5);
	}
	let t = e.closest("[class*=\"language-\"]");
	if (t) {
		for (let e of t.classList) if (e.startsWith("language-")) return e.slice(9);
	}
	return null;
}
async function yo(e) {
	if (!/<pre[\s>]/i.test(e) || (await _o(), !ho)) return e;
	let t = document.createElement("div");
	t.innerHTML = e;
	let n = t.querySelectorAll("pre");
	for (let e of n) {
		let t = e.querySelector("code");
		if (!t) continue;
		let n = vo(t);
		if (!n) continue;
		let r = t.textContent || "";
		try {
			e.outerHTML = ho.codeToHtml(r, {
				lang: n,
				theme: "dark-plus"
			});
		} catch {}
	}
	return t.innerHTML;
}
//#endregion
//#region src/components/SpPresentation.vue?vue&type=script&setup=true&lang.ts
var bo = ["data-source-file-push"], xo = { class: "sp-global-error" }, So = {
	key: 0,
	class: "sp-loading"
}, Co = { class: "sp-global-top" }, wo = { class: "sp-global-bottom" }, To = { class: "sp-slide-footer" }, Eo = { class: "sp-chunklet-hint" }, Do = {
	key: 0,
	class: "sp-save-spinner",
	"aria-hidden": "true"
}, Oo = { class: "sp-nav-bar" }, ko = ["title"], Ao = ["disabled"], jo = ["disabled"], Mo = ["title"], No = ["title"], Po = {
	key: 0,
	class: "sp-nav-more-menu"
}, Fo = { class: "sp-nav-more-icon" }, Io = { class: "sp-nav-more-item sp-nav-more-browse" }, Lo = { class: "sp-nav-pills" }, Ro = {
	key: 0,
	class: "sp-nav-pill-ellipsis"
}, zo = ["onClick", "aria-label"], Bo = {
	key: 1,
	class: "sp-chunklets-bar"
}, Vo = ["onClick"], Ho = { class: "sp-chunklets-bar-badge" }, Uo = {
	key: 2,
	class: "sp-progress"
}, Wo = /* @__PURE__ */ p({
	__name: "SpPresentation",
	props: {
		slides: {},
		rawSlideSources: {},
		transition: { default: "none" },
		transitionDuration: { default: 200 },
		presenter: {
			type: Boolean,
			default: !1
		},
		print: {
			type: [Boolean, String],
			default: !1
		},
		designWidth: { default: 1920 },
		designHeight: { default: 1080 },
		author: { default: "" },
		components: { default: () => ({}) },
		seed: { default: 12345678 },
		raw: {}
	},
	setup(t, { expose: n }) {
		let i = t, l = r(() => i.print === "slides" ? "print-slides" : i.print === "steps" ? "print-steps" : i.presenter ? "presenter" : "main"), { slides: f, currentIndex: m, current: h, total: g, goTo: _, nextSlide: b, prevSlide: S, setSlides: O } = le(i.slides), { stepIndex: N, totalSteps: P, isFirstStep: I, isLastStep: L, nextStep: V, prevStep: re } = cn(), U = !1, ie = null, ae = k(0), oe = [];
		function se(e, t) {
			return e.editableIndex === t.editableIndex && e.num === t.num && e.steps === t.steps && e.transition === t.transition && e.class === t.class && e.transitionDuration === t.transitionDuration && e.noToc === t.noToc && e.fakeEnd === t.fakeEnd && e.sourceFile === t.sourceFile && e.sourceLine === t.sourceLine && e.notes === t.notes;
		}
		let ue = te(null), K = te(null);
		R(() => i.raw?.before, (e) => {
			if (!e) {
				ue.value = null;
				return;
			}
			ue.value = p({
				template: `<div style="display:contents" class="sp-raw-before">${e}</div>`,
				components: i.components
			});
		}, { immediate: !0 }), R(() => i.raw?.after, (e) => {
			if (!e) {
				K.value = null;
				return;
			}
			K.value = p({
				template: `<div style="display:contents" class="sp-raw-after">${e}</div>`,
				components: i.components
			});
		}, { immediate: !0 });
		let { openPresenterWindow: q, closePresenter: de, presenterActive: fe, syncState: pe, syncBlackout: me, send: he, onMessage: ge, channel: _e } = Mn(), { transformStyle: ve, containerStyle: ye } = Nn(i.designWidth, i.designHeight), be = k(null), J = k(null), xe = k(null);
		Bn({
			currentIndex: m,
			stepIndex: N,
			contentVersion: ae,
			root: () => xe.value
		}), D("stepIndex", N), D("slideIndex", m), D("contentVersion", ae), D("slides", f), D("goTo", _), D("sp-components", i.components);
		let Y = k(i.rawSlideSources ?? f.value.map((e) => e.html));
		D("rawSlideSources", Y), Hi(() => {
			Bi.value && (Y.value = $i());
		});
		let Se = k(1), Ce = k(!1), we = r(() => window.location.pathname);
		R(m, (e, t) => {
			e !== t && (Se.value = e > t ? 1 : -1, Ce.value = !0, Tr());
		});
		let Te = r(() => {
			let e = h.value?.transition ?? i.transition;
			return e === "" ? "none" : e;
		}), Ee = r(() => {
			let e = `sp-${Te.value}`;
			return Te.value === "none" ? e : `${e} sp-dir-${Se.value === 1 ? "forward" : "backward"}`;
		}), De = r(() => Te.value === "none" ? 0 : h.value?.transitionDuration ?? i.transitionDuration), Oe = r(() => ({
			"--sp-design-width": `${i.designWidth}px`,
			"--sp-design-height": `${i.designHeight}px`,
			"--sp-transition-duration": `${De.value}ms`
		}));
		T(() => {
			Te.value === "none" || !Ce.value || !J.value || (Ce.value = !1, J.value.classList.add("sp-swapping"), J.value.offsetHeight, J.value.classList.remove("sp-swapping"));
		});
		let ke = r(() => m.value === 0), Ae = r(() => m.value === g.value - 1), je = r(() => g.value === 0 ? 0 : (m.value + 1) / g.value * 100), Me = r(() => {
			let e = Fe.value;
			if (e <= 23) return Array.from({ length: e }, (e, t) => ({
				type: "pill",
				index: t
			}));
			let t = [], n = m.value, r = Math.max(5, n - 5), i = Math.min(e - 1 - 5, n + 5);
			for (let e = 0; e < 5; e++) t.push({
				type: "pill",
				index: e
			});
			r > 5 && t.push({
				type: "ellipsis",
				id: "pre"
			});
			for (let e = r; e <= i; e++) t.push({
				type: "pill",
				index: e
			});
			i < e - 1 - 5 && t.push({
				type: "ellipsis",
				id: "post"
			});
			for (let n = e - 5; n < e; n++) t.push({
				type: "pill",
				index: n
			});
			return t;
		}), Ne = r(() => {
			let e = f.value.map((e, t) => e.fakeEnd ? t : -1).filter((e) => e >= 0), t = g.value - 1;
			return t >= 0 && !e.includes(t) && e.push(t), e.sort((e, t) => e - t);
		}), Pe = r(() => Ne.value.find((e) => e >= m.value) ?? g.value - 1), Fe = r(() => Pe.value + 1), Ie = r(() => ln(h.value)), Le = r(() => Ie.value?.html ?? "");
		function Re() {
			L.value ? m.value < g.value - 1 && b() : V();
		}
		function ze() {
			I.value ? m.value > 0 && S() : re();
		}
		let Be = r(() => m.value === 0 ? null : f.value[m.value - 1] ?? null), Ve = r(() => ln(Be.value)), He = r(() => Ve?.value?.html ?? ""), Ue = r(() => Ve?.value?.steps ?? 0), We = r(() => m.value >= g.value - 1 ? null : f.value[m.value + 1] ?? null), Ge = r(() => ln(We.value)), Ke = r(() => Ge?.value?.html ?? "");
		r(() => Ge?.value?.steps ?? "");
		function qe() {
			document.fullscreenElement ? document.exitFullscreen().catch(() => {}) : document.documentElement.requestFullscreen().catch(() => {});
		}
		function Je() {
			fe.value ? de() : q();
		}
		let X = Rn();
		G.config = X;
		function Ye() {
			try {
				let e = sessionStorage.getItem("sp-live-overview");
				return sessionStorage.removeItem("sp-live-overview"), e === "1";
			} catch {
				return !1;
			}
		}
		let Xe = k(Ye());
		R(Xe, (e) => {
			G.overview = e;
		}, { immediate: !0 }), $n();
		let Ze = k(!1), Qe = k(!1), $e = k(!0), et = k(!1), tt = k(null);
		function nt(e) {
			let t = document.documentElement;
			e === "auto" ? t.removeAttribute("data-dark-mode") : t.dataset.darkMode = e;
		}
		function rt() {
			X.darkMode = X.darkMode === "dark" ? "light" : "dark";
		}
		let it = r(() => X.darkMode === "dark" ? "Dark" : "Light"), at = r(() => X.darkMode === "dark" ? "●" : "○");
		R(() => X.darkMode, nt, { immediate: !0 });
		let ot = r(() => X.navMode === "authoring");
		z(() => {
			G.navLocked = X.navLocked, G.currentIndex = m.value, G.stepIndex = N.value, G.total = g.value, G.effectiveLast = Pe.value, G.effectiveTotal = Fe.value, G.fakeEndIndices = Ne.value;
		}), G.toggleNavLock = () => {
			X.navLocked = !X.navLocked;
		}, G.goTo = _, G.next = Re, G.prev = ze, G.nextSlide = b, G.prevSlide = S, G.export = mo;
		let st = r(() => ({
			width: i.designWidth * X.overviewScale + "px",
			height: i.designHeight * X.overviewScale + "px"
		})), ct = r(() => ({
			transform: `scale(${X.overviewScale})`,
			transformOrigin: "top left",
			width: i.designWidth + "px",
			height: i.designHeight + "px"
		})), lt = r(() => f.value.map((e) => {
			let t = document.createElement("div");
			t.innerHTML = e.html;
			let n = t.querySelector("h1,h2,h3");
			return n ? parseInt(n.tagName[1]) : 0;
		}));
		function ut(e) {
			Xe.value = !1, ie = 0, _(e);
		}
		let dt = k(!1);
		function ft() {
			dt.value = !0;
		}
		function pt() {
			dt.value = !1;
		}
		function mt(e) {
			pt(), _(e);
		}
		R(h, (e, t) => {
			P.value = sn(e.html).steps, t?.num !== e?.num && (ie === null ? U ? (N.value = Math.min(Math.max(N.value, 0), Math.max(0, P.value - 1)), U = !1) : Se.value === -1 ? N.value = Math.max(0, P.value - 1) : N.value = 0 : (N.value = Math.min(Math.max(ie, 0), Math.max(0, P.value - 1)), ie = null));
		});
		let ht = k(!1);
		R([m, N], () => {
			ht.value || pe(m.value, N.value);
		}, { flush: "post" }), R([m, N], () => {
			i.presenter || gt();
		}, { flush: "post" });
		function gt() {
			let e = `#${m.value}/${N.value}`;
			history.replaceState(null, "", e);
		}
		function _t() {
			let e = location.hash.match(/^#(\d+)(?:\/(\d+))?$/);
			if (!e) return;
			let t = parseInt(e[1], 10), n = e[2] === void 0 ? 0 : parseInt(e[2], 10);
			t >= 0 && t < g.value && (t !== m.value && (U = !0), _(t), N.value = n);
		}
		function vt() {
			_t();
		}
		ge("sync", (e) => {
			ht.value = !0, e.slide !== m.value && (U = !0), _(e.slide), N.value = e.step, v(() => {
				ht.value = !1;
			});
		}), ge("presenter-ready", () => {
			pe(m.value, N.value);
		}), ge("presenter-close", () => {
			de();
		}), ge("blackout", (e) => {
			Qe.value = e.active;
		}), i.presenter && (he("presenter-ready"), window.addEventListener("beforeunload", () => {
			he("presenter-close");
		}));
		function yt() {
			Qe.value = !Qe.value, me(Qe.value);
		}
		function bt() {
			Qe.value && (Qe.value = !1, me(!1));
		}
		let xt = [...Bt._keymapSetups];
		Bt.applyAnimRegistrations();
		let { rebuildKeymap: St } = jn({
			next: Re,
			prev: ze,
			goTo: _,
			goToPrevBegin: Tt,
			goToNextBegin: Dt,
			goToPrevEnd: Et,
			goToNextEnd: Ot,
			currentIndex: m,
			current: h,
			total: g,
			nextStep: V,
			prevStep: re,
			stepIndex: N,
			totalSteps: P,
			isLastStep: L,
			isFirstStep: I,
			onPresenterToggle: Je,
			onOverviewToggle: () => Xe.value = !Xe.value,
			onOverviewExit: () => {
				Xe.value = !1;
			},
			onGoPrompt: ft,
			onBlackoutToggle: yt,
			onBlackoutExit: bt,
			onDevPaneToggle: () => {
				X.proMode ? kt() : rt();
			},
			onChunkBarToggle: Rt
		}, {
			getContext: () => ({
				overview: Xe.value,
				presenter: fe.value,
				blackout: Qe.value,
				devPane: Ze.value,
				dragging: G.dragging,
				goPrompt: dt.value,
				authoring: ot.value
			}),
			extraSetups: xt
		});
		C(() => {
			h.value && (P.value = sn(h.value.html).steps), i.presenter ? $e.value = !1 : (_t(), v(() => {
				gt(), $e.value = !1;
			}), window.addEventListener("hashchange", vt)), document.addEventListener("click", Nt, !0), Ct(i.seed), oe = f.value.map((e) => e.html), wt(f.value.map((e, t) => t)), ci(() => l.value === "main" && X.navMode === "authoring", () => l.value === "main");
			let e = () => l.value === "main" && X.navMode === "authoring", t = () => {
				ni(e()), e() ? ei() : ti();
			}, n = null;
			new MutationObserver(() => {
				e() && (n && clearTimeout(n), n = setTimeout(() => {
					n = null, ei();
				}, 60));
			}).observe(document.body, {
				childList: !0,
				subtree: !0
			}), R([() => X.navMode, l], t, { immediate: !0 });
		});
		function Ct(e) {
			if (document.head.querySelectorAll("link[rel=icon]").length == 0) {
				let [t, n, r, i, a] = [
					"🐯",
					-20,
					14,
					-.85,
					1
				], o = (180 + (e - 12345678)) % 360, s = document.createElement("link");
				s.setAttribute("rel", "icon"), s.setAttribute("type", "image/svg+xml"), s.setAttribute("href", `data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20style='filter:hue-rotate(${o}deg)'%20viewBox='0%200%2016%2016'%3E%3Ctext%20transform='scale(${i},${a})'%20x='${n}'%20y='${r}'%3E${t}%3C/text%3E%3C/svg%3E`), document.head.append(s);
			}
		}
		async function wt(e) {
			for (let t of e) {
				let e = f.value[t];
				if (!e) continue;
				let n = await yo(e.html);
				n !== e.html && f.value[t] === e && (f.value[t] = {
					...e,
					html: n
				});
			}
		}
		w(() => {
			document.removeEventListener("click", Nt, !0), window.removeEventListener("hashchange", vt), window.removeEventListener("keydown", tn);
		});
		function Tt() {
			N.value > 0 ? N.value = 0 : m.value > 0 && (ie = 0, _(m.value - 1));
		}
		function Et() {
			m.value > 0 && _(m.value - 1);
		}
		function Dt() {
			m.value < g.value - 1 && (ie = 0, _(m.value + 1));
		}
		function Ot() {
			N.value < P.value - 1 ? N.value = sn(f.value[m.value].html).steps - 1 : m.value < g.value - 1 && (ie = Math.max(0, sn(f.value[m.value + 1].html).steps - 1), _(m.value + 1));
		}
		function kt() {
			Ze.value = !Ze.value;
		}
		function At() {
			wr(), Zr(), G.editMode = !1;
		}
		function jt() {
			G.editMode = !G.editMode, G.editMode || Zr();
		}
		function Mt(e) {
			X.navMode = e;
		}
		function Nt(e) {
			et.value && tt.value && !tt.value.contains(e.target) && (et.value = !1);
		}
		let Pt = r(() => {
			let e = G.selectedChunklet;
			return e ? Gn(e) : "click";
		});
		function Ft(e) {
			let t = e.currentTarget;
			if (!t) return {
				x: 0,
				y: 0
			};
			let n = t.getBoundingClientRect(), r = Kn();
			return {
				x: Math.round((e.clientX - n.left) / r),
				y: Math.round((e.clientY - n.top) / r)
			};
		}
		function It(e, t) {
			if (!e) return;
			let n = m.value, r = f.value[n];
			if (e.kind === "typst") {
				let i = Wn(e.html, t), a = `<div class="sp-chunklet-placeholder">chunklet: ${e.name}</div>`;
				f.value = f.value.map((e, t) => t === n ? {
					...e,
					html: e.html + "\n" + a
				} : e), Y.value[n] && (Y.value = Y.value.map((e, t) => t === n ? e + "\n" + a : e)), P.value = sn(h.value.html).steps, ae.value++, G.chunkletMode = !1, G.selectedChunklet = null, zt(i, r.editableIndex, e, {
					file: r.sourceFile,
					sourceLine: r.sourceLine
				});
				return;
			}
			let i = Wn(e.html, t), a = r.html;
			f.value = f.value.map((e, t) => t === n ? {
				...e,
				html: a + "\n" + i
			} : e), Y.value[n] && (Y.value = Y.value.map((e, t) => t === n ? e + "\n" + i : e)), P.value = sn(h.value.html).steps, ae.value++, G.chunkletMode = !1, G.selectedChunklet = null, zt(i, r.editableIndex);
		}
		function Lt(e) {
			if (G.selectedChunklet === e && G.chunkletMode) {
				Zt();
				return;
			}
			G.selectedChunklet = e, G.chunkletMode = !0;
		}
		function Rt() {
			G.showChunkletsBar = !G.showChunkletsBar;
		}
		function zt(e, t, n, r) {
			let i = J.value?.querySelector(".sp-slide-current");
			if (n?.kind === "typst") {
				let n = r?.file ?? null, i = r?.sourceLine == null ? null : String(r.sourceLine);
				n && i && fetch("/__sp_edit", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						action: "insert-chunk",
						kind: "typst",
						src: e,
						file: n,
						sourceLine: i,
						editableIndex: t
					})
				}).catch(() => {});
				return;
			}
			let a = J.value?.querySelector(".sp-slide-current [data-source-file-push] + *") ?? i, o = i ? pn(a) : null;
			fetch("/__sp_edit", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					action: "insert-chunk",
					html: e,
					file: o,
					editableIndex: t
				})
			}).catch(() => {});
		}
		let Vt = k({
			x: 0,
			y: 0
		}), Ut = k({
			x: 0,
			y: 0
		}), Gt = k(!1), Kt = r(() => {
			let e = Math.min(Vt.value.x, Ut.value.x), t = Math.min(Vt.value.y, Ut.value.y), n = Math.abs(Ut.value.x - Vt.value.x), r = Math.abs(Ut.value.y - Vt.value.y);
			return {
				left: e + "px",
				top: t + "px",
				width: n + "px",
				height: r + "px"
			};
		});
		function qt(e) {
			e.preventDefault(), Vt.value = Ft(e), Ut.value = { ...Vt.value }, Gt.value = !0;
		}
		function Yt(e) {
			Gt.value && (Ut.value = Ft(e));
		}
		function Xt(e) {
			if (!Gt.value) return;
			Gt.value = !1;
			let t = G.selectedChunklet;
			if (!t) return;
			let n = Gn(t), r = Vt.value, i = Ut.value, a = Math.abs(i.x - r.x), o = Math.abs(i.y - r.y);
			n === "drag" && !(a < 5 && o < 5) ? It(t, {
				x: Math.min(r.x, i.x),
				y: Math.min(r.y, i.y),
				w: Math.abs(i.x - r.x),
				h: Math.abs(i.y - r.y)
			}) : It(t, {
				x: r.x,
				y: r.y
			});
		}
		function Zt() {
			G.chunkletMode = !1, G.selectedChunklet = null, Gt.value = !1;
		}
		R(() => X.navMode, (e, t) => {
			if (et.value = !1, dt.value = !1, Ze.value = !1, e !== t) if (e === "authoring") {
				Xe.value = !1;
				try {
					sessionStorage.removeItem("sp-live-overview");
				} catch {}
				Qe.value = !1, me(!1), G.showChunkletsBar = !0;
			} else wr(), Zr(), G.editMode = !1, Zt(), G.showChunkletsBar = !1;
		}, { immediate: !0 });
		let Qt = k(null);
		R(() => G.chunkletMode, (e) => {
			e ? window.addEventListener("keydown", tn) : window.removeEventListener("keydown", tn);
		}), R(() => G.dragging, (e) => {
			if (!e && Qt.value != null) {
				let e = Qt.value;
				Qt.value = null, nn(e);
			}
		});
		function tn(e) {
			e.key === "Escape" && Zt();
		}
		R(ae, async () => {
			await v(), J.value && ri(J.value);
		});
		function nn(e) {
			if (xr() || G.dragging) {
				Qt.value = e;
				return;
			}
			Qt.value = null, e = Qi(e), Bi.value = e, Y.value = ce(e);
			let t = en($t(Jt(e))), n = document.createElement("div");
			n.innerHTML = t;
			let r = W(n);
			if (r.length === 0) return;
			let i = f.value, a = oe, o = [], s = [];
			for (let e = 0; e < r.length; e++) {
				let t = r[e].html;
				i[e] && a[e] === t && se(i[e], r[e]) ? o.push(i[e]) : (o.push(r[e]), s.push(e));
			}
			oe = r.map((e) => e.html);
			let c = m.value, l = N.value, u = Math.min(c, o.length - 1);
			U = !0, O(o), m.value = u, P.value = sn(h.value.html).steps, u === c ? (N.value = Math.min(l, P.value - 1), U = !1) : N.value = 0, wt(s).then(() => {
				ae.value++;
			});
		}
		return n({ updateSlides: nn }), (n, r) => (E(), s("div", {
			ref_key: "rootEl",
			ref: xe,
			class: y(["sp-presentation", { "sp-presenter-mode": t.presenter }]),
			style: x(Oe.value)
		}, [
			c("span", {
				style: { display: "none" },
				"data-source-file-push": we.value
			}, null, 8, bo),
			i.raw?.before ? (E(), a(j(ue.value), { key: 0 })) : o("", !0),
			F(Ht).length > 0 ? (E(), s("div", {
				key: 1,
				class: "sp-global-error-overlay",
				onClick: r[0] ||= H((e) => F(Wt)(), ["self"])
			}, [c("div", xo, [r[19] ||= c("h3", null, "Global Errors", -1), c("ul", null, [(E(!0), s(e, null, A(F(Ht), (e, t) => (E(), s("li", { key: t }, M(e), 1))), 128))])])])) : o("", !0),
			l.value == "main" ? (E(), s(e, { key: 2 }, [
				$e.value ? (E(), s("div", So, [...r[20] ||= [c("div", { class: "sp-loading-text" }, "Loading…", -1)]])) : o("", !0),
				B(c("div", {
					class: "sp-viewport",
					style: x(F(ye)),
					ref_key: "viewportEl",
					ref: be
				}, [c("div", {
					class: "sp-scale-wrap",
					style: x(F(ve))
				}, [
					c("div", Co, [ee(n.$slots, "global-top")]),
					c("div", {
						class: y(Ee.value),
						ref_key: "transitionWrapEl",
						ref: J
					}, [
						Be.value ? (E(), a(pa, {
							class: "sp-slide-prev",
							key: F(m) - 1,
							slide: Be.value,
							html: He.value,
							fixedStep: Ue.value - 1,
							components: i.components
						}, null, 8, [
							"slide",
							"html",
							"fixedStep",
							"components"
						])) : o("", !0),
						F(h) ? (E(), a(pa, {
							class: "sp-slide-current",
							key: F(m),
							slide: F(h),
							html: Le.value,
							components: i.components
						}, null, 8, [
							"slide",
							"html",
							"components"
						])) : o("", !0),
						We.value ? (E(), a(pa, {
							class: "sp-slide-next",
							key: F(m) + 1,
							slide: We.value,
							html: Ke.value,
							fixedStep: 0,
							components: i.components
						}, null, 8, [
							"slide",
							"html",
							"components"
						])) : o("", !0)
					], 2),
					c("div", wo, [ee(n.$slots, "global-bottom", {}, () => [c("footer", To, [c("span", null, M(F(G).config.speaker), 1), c("span", null, M(F(m) + 1) + " / " + M(Fe.value), 1)])])]),
					F(G).chunkletMode ? (E(), s("div", {
						key: 0,
						class: y(["sp-chunklet-overlay", { "sp-chunklet-drag": Pt.value === "drag" }]),
						onPointerdown: qt,
						onPointermove: Yt,
						onPointerup: Xt
					}, [c("div", Eo, [u(M(Pt.value === "drag" ? "Click + drag to draw " + F(G).selectedChunklet?.name : Pt.value === "click" ? "Click to place " + F(G).selectedChunklet?.name : "Click to insert " + F(G).selectedChunklet?.name) + " ", 1), r[21] ||= c("span", { class: "sp-chunklet-hint-esc" }, "ESC to cancel", -1)]), Gt.value ? (E(), s("div", {
						key: 0,
						class: "sp-chunklet-preview",
						style: x(Kt.value)
					}, null, 4)) : o("", !0)], 34)) : o("", !0),
					F(G).dragging || F(G).editMode ? (E(), s("button", {
						key: 1,
						class: "sp-edit-quit-btn",
						title: "Quit edit mode (save and exit)",
						onClick: r[1] ||= H((e) => At(), ["stop"])
					}, " quit edit mode ")) : o("", !0),
					(F(G).dragging || F(G).editMode) && F(Z) !== "idle" ? (E(), s("div", {
						key: 2,
						class: y(["sp-save-chip", "sp-save-" + F(Z)]),
						role: "status"
					}, [F(Z) === "saving" ? (E(), s("span", Do)) : o("", !0), F(Z) === "saving" ? (E(), s(e, { key: 1 }, [u("saving…")], 64)) : F(Z) === "saved" ? (E(), s(e, { key: 2 }, [u("saved")], 64)) : F(Z) === "error" ? (E(), s(e, { key: 3 }, [u("save failed")], 64)) : o("", !0)], 2)) : o("", !0)
				], 4)], 4), [[ne, !$e.value]]),
				c("nav", { class: y(["sp-nav", { locked: F(X).navLocked }]) }, [c("div", Oo, [
					c("button", {
						class: y(["sp-nav-btn sp-nav-lock", { locked: F(X).navLocked }]),
						title: F(X).navLocked ? "Unlock nav" : "Lock nav visible",
						onClick: r[2] ||= (e) => F(X).navLocked = !F(X).navLocked
					}, [...r[22] ||= [c("svg", {
						width: "14",
						height: "14",
						viewBox: "0 0 14 14",
						fill: "none"
					}, [c("rect", {
						x: "3",
						y: "5",
						width: "8",
						height: "7",
						rx: "1",
						stroke: "currentColor",
						"stroke-width": "1.2",
						fill: "none"
					}), c("path", {
						d: "M4.5 5V3.5a2.5 2.5 0 0 1 5 0V5",
						stroke: "currentColor",
						"stroke-width": "1.2",
						fill: "none"
					})], -1)]], 10, ko),
					c("button", {
						class: "sp-nav-btn",
						disabled: ke.value && F(I),
						"aria-label": "Previous",
						onClick: ze
					}, [...r[23] ||= [c("svg", {
						width: "20",
						height: "20",
						viewBox: "0 0 20 20",
						fill: "none"
					}, [c("path", {
						d: "M12 4l-6 6 6 6",
						stroke: "currentColor",
						"stroke-width": "2",
						"stroke-linecap": "round"
					})], -1)]], 8, Ao),
					c("span", {
						class: "sp-nav-counter",
						onClick: ft
					}, M(F(m) + 1) + " / " + M(Fe.value), 1),
					c("button", {
						class: "sp-nav-btn",
						disabled: Ae.value && F(L),
						"aria-label": "Next",
						onClick: Re
					}, [...r[24] ||= [c("svg", {
						width: "20",
						height: "20",
						viewBox: "0 0 20 20",
						fill: "none"
					}, [c("path", {
						d: "M8 4l6 6-6 6",
						stroke: "currentColor",
						"stroke-width": "2",
						"stroke-linecap": "round"
					})], -1)]], 8, jo),
					ot.value ? o("", !0) : (E(), s("button", {
						key: 0,
						class: "sp-nav-btn sp-fullscreen-btn",
						"aria-label": "Toggle fullscreen",
						title: "Fullscreen (F)",
						onClick: qe
					}, [...r[25] ||= [c("svg", {
						width: "16",
						height: "16",
						viewBox: "0 0 16 16",
						fill: "none"
					}, [c("path", {
						d: "M3 3h3M3 13h3M13 3h-3M13 13h-3",
						stroke: "currentColor",
						"stroke-width": "1.5",
						"stroke-linecap": "round"
					}), c("path", {
						d: "M3 6v4M13 6v4",
						stroke: "currentColor",
						"stroke-width": "1.5",
						"stroke-linecap": "round"
					})], -1)]])),
					ot.value ? o("", !0) : (E(), s("button", {
						key: 1,
						class: y(["sp-nav-btn", { active: F(fe) }]),
						"aria-label": "Toggle presenter",
						title: "Presenter (P)",
						onClick: Je
					}, [...r[26] ||= [c("svg", {
						width: "16",
						height: "16",
						viewBox: "0 0 16 16",
						fill: "none"
					}, [
						c("rect", {
							x: "2",
							y: "3",
							width: "12",
							height: "10",
							rx: "1",
							stroke: "currentColor",
							"stroke-width": "1.3",
							fill: "none"
						}),
						c("rect", {
							x: "5",
							y: "6",
							width: "6",
							height: "4",
							rx: ".5",
							stroke: "currentColor",
							"stroke-width": "1",
							fill: "none"
						}),
						c("path", {
							d: "M6 13v1h4v-1",
							stroke: "currentColor",
							"stroke-width": "1.3",
							fill: "none"
						})
					], -1)]], 2)),
					ot.value ? (E(), s(e, { key: 2 }, [
						r[27] ||= c("span", {
							class: "sp-nav-divider",
							"aria-hidden": "true"
						}, null, -1),
						c("button", {
							class: y(["sp-nav-btn sp-nav-tool-btn", { active: F(G).showChunkletsBar }]),
							"aria-label": "Chunklets",
							title: F(G).showChunkletsBar ? "Hide chunklets" : "Show chunklets",
							onClick: r[3] ||= (e) => Rt()
						}, "▤", 10, Mo),
						c("button", {
							class: y(["sp-nav-btn sp-nav-tool-btn", { active: Ze.value }]),
							"aria-label": "Dev tools",
							title: "Dev tools",
							onClick: r[4] ||= (e) => kt()
						}, "◇", 2),
						c("button", {
							class: y(["sp-nav-btn sp-nav-tool-btn", { active: F(G).editMode }]),
							"aria-label": "Edit properties",
							title: "Edit element properties",
							onClick: r[5] ||= (e) => jt()
						}, "⚙", 2)
					], 64)) : o("", !0),
					c("div", {
						class: "sp-nav-more",
						ref_key: "moreMenuEl",
						ref: tt
					}, [c("button", {
						class: y(["sp-nav-btn sp-nav-more-btn", { active: et.value || ot.value }]),
						"aria-label": "More options",
						title: "More… (" + (ot.value ? "Authoring" : "Presenting") + ")",
						onClick: r[6] ||= (e) => et.value = !et.value
					}, "⋯", 10, No), et.value ? (E(), s("div", Po, [
						c("button", {
							class: "sp-nav-more-item",
							onClick: r[7] ||= (e) => {
								rt(), et.value = !1;
							}
						}, [c("span", Fo, M(at.value), 1), u(" " + M(it.value), 1)]),
						r[38] ||= c("div", { class: "sp-nav-more-divider" }, null, -1),
						ot.value ? (E(), s(e, { key: 0 }, [
							c("button", {
								class: "sp-nav-more-item",
								onClick: r[8] ||= (e) => {
									F(G).export(), et.value = !1;
								}
							}, [...r[28] ||= [c("span", { class: "sp-nav-more-icon" }, "↧", -1), u(" Export standalone ", -1)]]),
							r[30] ||= c("div", { class: "sp-nav-more-divider" }, null, -1),
							c("button", {
								class: "sp-nav-more-item",
								onClick: r[9] ||= (e) => Mt("present")
							}, [...r[29] ||= [c("span", { class: "sp-nav-more-icon" }, "▶", -1), u(" Presenting mode… ", -1)]])
						], 64)) : (E(), s(e, { key: 1 }, [
							c("button", {
								class: "sp-nav-more-item",
								onClick: r[10] ||= (e) => {
									Xe.value = !Xe.value, et.value = !1;
								}
							}, [...r[31] ||= [c("span", { class: "sp-nav-more-icon" }, "⊞", -1), u(" Overview ", -1)]]),
							c("button", {
								class: "sp-nav-more-item",
								onClick: r[11] ||= (e) => yt()
							}, [c("span", { class: y(["sp-nav-more-icon sp-nav-more-icon-blackout", { active: Qe.value }]) }, "●", 2), r[32] ||= u(" Blackout ", -1)]),
							c("div", Io, [
								c("button", {
									class: "sp-nav-more-browse-btn",
									title: "End of previous slide (A)",
									onClick: r[12] ||= (e) => Et()
								}, [...r[33] ||= [c("svg", {
									width: "16",
									height: "16",
									viewBox: "0 0 16 16",
									fill: "none"
								}, [c("path", {
									d: "M10 3L5 8l5 5",
									stroke: "currentColor",
									"stroke-width": "1.5",
									"stroke-linecap": "round"
								}), c("path", {
									d: "M4 3v10",
									stroke: "currentColor",
									"stroke-width": "1.5",
									"stroke-linecap": "round"
								})], -1)]]),
								r[35] ||= u(" | ", -1),
								c("button", {
									class: "sp-nav-more-browse-btn",
									title: "End of next slide (Z)",
									onClick: r[13] ||= (e) => Ot()
								}, [...r[34] ||= [c("svg", {
									width: "16",
									height: "16",
									viewBox: "0 0 16 16",
									fill: "none"
								}, [c("path", {
									d: "M6 13l5-5-5-5",
									stroke: "currentColor",
									"stroke-width": "1.5",
									"stroke-linecap": "round"
								}), c("path", {
									d: "M12 13V3",
									stroke: "currentColor",
									"stroke-width": "1.5",
									"stroke-linecap": "round"
								})], -1)]])
							]),
							r[37] ||= c("div", { class: "sp-nav-more-divider" }, null, -1),
							c("button", {
								class: "sp-nav-more-item",
								onClick: r[14] ||= (e) => Mt("authoring")
							}, [...r[36] ||= [c("span", { class: "sp-nav-more-icon" }, "✎", -1), u(" Authoring mode… ", -1)]])
						], 64))
					])) : o("", !0)], 512)
				]), c("div", Lo, [(E(!0), s(e, null, A(Me.value, (t) => (E(), s(e, { key: t.type === "pill" ? "p" + t.index : t.id }, [t.type === "ellipsis" ? (E(), s("span", Ro, "…")) : (E(), s("button", {
					key: 1,
					class: y(["sp-nav-pill", {
						active: t.index === F(m),
						"sp-nav-pill-h1": lt.value[t.index] === 1,
						"sp-nav-pill-h2": lt.value[t.index] === 2,
						"sp-nav-pill-h3": lt.value[t.index] === 3
					}]),
					onClick: (e) => {
						F(_)(t.index), N.value = 0;
					},
					"aria-label": "Go to slide " + (t.index + 1)
				}, null, 10, zo))], 64))), 128))])], 2),
				F(G).showChunkletsBar && F(G).chunkletDefs.length ? (E(), s("div", Bo, [(E(!0), s(e, null, A(F(G).chunkletDefs, (e) => (E(), s("button", {
					key: e.name,
					class: y(["sp-chunklets-bar-btn", { active: F(G).selectedChunklet === e }]),
					onClick: (t) => Lt(e)
				}, [u(M(e.name) + " ", 1), c("span", Ho, M(F(Gn)(e)), 1)], 10, Vo))), 128)), c("button", {
					class: "sp-chunklets-bar-btn",
					onClick: r[15] ||= (e) => F(G).showChunkletsBar = !F(G).showChunkletsBar
				}, "×")])) : o("", !0),
				ot.value ? o("", !0) : (E(), s("div", Uo, [c("div", {
					class: "sp-progress-bar",
					style: x({ width: je.value + "%" })
				}, null, 4)])),
				Qe.value ? (E(), s("div", {
					key: 3,
					class: "sp-main-blackout",
					onClick: r[16] ||= (e) => Qe.value = !1
				}, [...r[39] ||= [c("span", { class: "sp-main-blackout-hint" }, "click to dismiss", -1)]])) : o("", !0)
			], 64)) : l.value == "presenter" ? (E(), a(Ja, {
				key: 3,
				current: F(h),
				currentIndex: F(m),
				total: F(g),
				activeHtml: Le.value,
				progressPercent: je.value,
				blackout: Qe.value,
				exitBlackout: bt,
				components: i.components,
				designWidth: i.designWidth,
				designHeight: i.designHeight,
				config: F(X),
				slides: F(f)
			}, null, 8, [
				"current",
				"currentIndex",
				"total",
				"activeHtml",
				"progressPercent",
				"blackout",
				"components",
				"designWidth",
				"designHeight",
				"config",
				"slides"
			])) : l.value == "print-slides" || l.value == "print-steps" ? (E(), a(Xa, {
				key: 4,
				steps: l.value == "print-steps",
				components: i.components,
				designWidth: i.designWidth,
				designHeight: i.designHeight,
				config: F(X),
				slides: F(f),
				currentIndex: F(m),
				stepIndex: F(N)
			}, null, 8, [
				"steps",
				"components",
				"designWidth",
				"designHeight",
				"config",
				"slides",
				"currentIndex",
				"stepIndex"
			])) : o("", !0),
			Xe.value ? (E(), a(to, {
				key: 5,
				slides: F(f),
				currentIndex: F(m),
				slideHeadingLevels: lt.value,
				overviewThumbStyle: st.value,
				overviewSlideStyle: ct.value,
				components: i.components,
				onClose: r[17] ||= (e) => Xe.value = !1,
				onSelect: ut
			}, null, 8, [
				"slides",
				"currentIndex",
				"slideHeadingLevels",
				"overviewThumbStyle",
				"overviewSlideStyle",
				"components"
			])) : o("", !0),
			d(Pa, {
				visible: Ze.value,
				"export-fn": F(G).export,
				onClose: r[18] ||= (e) => Ze.value = !1
			}, null, 8, ["visible", "export-fn"]),
			d(Ri),
			dt.value ? (E(), a(fo, {
				key: 6,
				slides: F(f),
				designWidth: i.designWidth,
				designHeight: i.designHeight,
				components: i.components,
				total: F(g),
				onClose: pt,
				onSelect: mt
			}, null, 8, [
				"slides",
				"designWidth",
				"designHeight",
				"components",
				"total"
			])) : o("", !0),
			i.raw?.after ? (E(), a(j(K.value), { key: 7 })) : o("", !0)
		], 6));
	}
}), Go = /* @__PURE__ */ p({
	__name: "SpAlternatives",
	props: {
		at: { default: 0 },
		cycle: {
			type: Boolean,
			default: !1
		}
	},
	setup(t) {
		let n = t, i = k(null), o = g("stepIndex") ?? { value: 0 }, l = I();
		function u() {
			let e = i.value?.closest(".sp-slide")?.querySelector("[data-fixed-step]")?.getAttribute("data-fixed-step");
			return e == null ? o.value : parseInt(e);
		}
		let d = r(() => (l.default?.() ?? []).filter((e) => typeof e.type == "string")), f = r(() => {
			if (d.value.length === 0) return -1;
			let e = u() - (typeof n.at == "string" ? parseInt(n.at, 10) : n.at);
			return e < 0 ? -1 : !n.cycle && e >= d.value.length ? d.value.length - 1 : e % d.value.length;
		});
		return (t, n) => (E(), s(e, null, [c("span", {
			ref_key: "ghostEl",
			ref: i,
			style: { display: "none" }
		}, null, 512), (E(!0), s(e, null, A(d.value, (e, t) => (E(), a(j(e), {
			key: t,
			class: y(t === f.value ? "sp-anim-shown" : "sp-anim-hidden sp-hidden-is-empty")
		}, null, 8, ["class"]))), 128))], 64));
	}
}), Ko = /* @__PURE__ */ p({
	__name: "SpAnim",
	props: {
		spec: {},
		at: { default: "+0" },
		noJump: {
			type: [Boolean, String],
			default: !1
		}
	},
	setup(e) {
		let t = e, n = g("stepIndex"), i = g("animInstances"), a = k(null);
		function o() {
			if (!a) return n.value;
			let e = p().querySelector("[data-fixed-step]")?.getAttribute("data-fixed-step");
			return e == null ? n.value : parseInt(e);
		}
		function c(e) {
			let t = e.match(/^(\d+(?:\.\d+)?)(ms|s)\s+(.+)$/);
			if (t) {
				let e = parseFloat(t[1]) * (t[2] === "s" ? 1e3 : 1), n = t[3], r = c(n);
				for (let t of r) t.delayedBy = e;
				return r;
			}
			let n = e.match(/^@(\w+)(?:\((.*)\))?$/);
			if (n) {
				let e = ge(n[1]);
				if (e) return e.parse(n[2] ?? "");
			}
			return e.startsWith("-") ? [{
				type: "hide",
				selector: e.slice(1)
			}] : [{
				type: "show",
				selector: e
			}];
		}
		function l(e) {
			let t = [], n = e.split("^").map((e) => e.trim());
			for (let e of n) t.push(...c(e));
			return t;
		}
		let u = r(() => (t.spec || "").split("|"));
		function d() {
			let e = t.at || "+0";
			if (e.startsWith("+") || e.startsWith("-")) throw Error("Relative at offset not supported in SpAnim, absolute at should be produced by useSteps");
			return parseInt(e, 10);
		}
		let f = r(() => {
			if (!t.spec) return [];
			let e = [];
			for (let t of u.value) {
				let n = t.trim(), r = n.match(/^@(\w+)\((.+)\)$/);
				if (r) {
					let t = ge(r[1]);
					if (t?.expand) {
						let n = t.expand(r[2], p());
						for (let t of n) e.push(t);
						continue;
					}
				}
				e.push(l(n));
			}
			return e;
		});
		function p() {
			let e = a.value;
			if (!e) throw "not yet";
			for (; !e.classList.contains("sp-slide");) if (e = e.parentElement, e === null) throw "should not happen: .sp-anim-ghost has no .sp-slide ancestor";
			return e;
		}
		let m = -1, h = /* @__PURE__ */ new Map();
		function _() {
			for (let e of h.values()) for (let t of e) clearTimeout(t);
			h.clear();
		}
		function v(e, t = !1) {
			let n = d(), r = f.value[e - n - 1];
			if (!r) return;
			let i = p(), a = [...r].sort((e, t) => (e.delayedBy ?? 0) - (t.delayedBy ?? 0));
			for (let n of a) {
				let r = G._animActionTypes[n.type];
				if (r) if (n.delayedBy && !t) {
					let a = setTimeout(() => {
						try {
							r.apply(i, n, t);
						} catch (t) {
							console.error("(Caught) Error applying anim action:", t), Ut(`Error applying anim action at step ${e}: ${t}`);
						}
					}, n.delayedBy), o = h.get(e) ?? [];
					o.push(a), h.set(e, o);
				} else try {
					r.apply(i, n, t);
				} catch (t) {
					console.error("(Caught) Error applying anim action:", t), Ut(`Error applying anim action at step ${e}: ${t}`);
				}
			}
		}
		function y(e) {
			let t = [];
			for (let e of f.value) t.push(...e);
			for (let n of t.reverse()) try {
				G._animActionTypes[n.type]?.init?.(e, n);
			} catch (e) {
				console.error("(Caught) Error initializing anim action:", e), Ut(`Error initializing anim action: ${e}`);
			}
		}
		function b(e, t) {
			let n = p();
			_(), y(n);
			for (let n = 1; n <= e; n++) v(n, t);
		}
		function x(e, t) {
			if (e !== m) {
				if (e > m) for (let n = m + 1; n <= e; n++) v(n, t || n < e);
				else b(e, !0);
				m = e;
			}
		}
		function S(e = !0) {
			let t = o();
			b(t, e), m = t;
		}
		return C(() => {
			let e = {
				syncToStep: x,
				refresh: S
			};
			i.add(e), S(), w(() => {
				_(), i.delete(e);
			});
		}), (e, t) => (E(), s("span", {
			class: "sp-anim-ghost",
			ref_key: "animEl",
			ref: a
		}, null, 512));
	}
}), qo = ["data-debug"], Jo = {
	key: 0,
	class: "sp-drag-edit-overlay"
}, Yo = ["onMousedown", "onTouchstart"], Xo = .25, Zo = /*#__PURE__*/ Li(/* @__PURE__ */ p({
	__name: "SpDrag",
	props: {
		rbox: { default: "" },
		x: { default: 0 },
		y: { default: 0 },
		w: { default: "auto" },
		h: { default: "auto" },
		rotate: { default: 0 },
		editableIndex: { default: -1 }
	},
	setup(t) {
		let n = g("slideIndex", k(0)), i = t, a = r(() => {
			if (!i.rbox) return null;
			let e = i.rbox.split("|");
			return e.length < 5 ? null : {
				x: parseFloat(e[0]),
				y: parseFloat(e[1]),
				w: (/^\d+\.?\d*$/.test(e[2]), e[2]),
				h: (/^\d+\.?\d*$/.test(e[3]), e[3]),
				rotate: parseFloat(e[4])
			};
		}), l = k(null), u = k(!1), d = [
			"nw",
			"n",
			"ne",
			"e",
			"se",
			"s",
			"sw",
			"w"
		], f = k(0), p = k(0), m = k("auto"), h = k("auto"), _ = k(0);
		function v(e) {
			if (typeof e == "number") return e;
			let t = parseFloat(e);
			return isNaN(t) ? 0 : t;
		}
		function b() {
			let e = document.querySelector(".sp-scale-wrap");
			if (!e) return 1;
			let t = window.getComputedStyle(e).transform;
			if (!t || t === "none") return 1;
			let n = t.match(/matrix\(([^)]+)\)/);
			if (n) return parseFloat(n[1].split(", ")[0]) || 1;
			let r = t.match(/matrix3d\(([^)]+)\)/);
			return r && parseFloat(r[1].split(", ")[0]) || 1;
		}
		function S() {
			let e = l.value?.closest("#sp-presentation"), t = e ? getComputedStyle(e) : null, n = parseFloat(t?.getPropertyValue("--sp-design-width") ?? ""), r = parseFloat(t?.getPropertyValue("--sp-design-height") ?? "");
			return {
				width: Number.isFinite(n) ? n : 1920,
				height: Number.isFinite(r) ? r : 1080
			};
		}
		function T() {
			let { width: e, height: t } = S();
			return {
				x: e * Xo,
				y: t * Xo,
				w: e * (1 - 2 * Xo),
				h: t * (1 - 2 * Xo),
				rotate: 0
			};
		}
		function D(e) {
			let t = Ki(i.editableIndex);
			if (t) return t[e];
			let n = a.value;
			return n ? n[e] : i.rbox ? i[e] : T()[e];
		}
		function O() {
			f.value = v(D("x")), p.value = v(D("y")), m.value = D("w"), h.value = D("h"), _.value = v(D("rotate")), j = L(!0);
		}
		let j = "";
		function te(e) {
			let t = e;
			if (!t || typeof t.closest != "function") return !1;
			if (t.closest(".sp-edit-panel")) return !0;
			let n = t.tagName;
			return n === "INPUT" || n === "TEXTAREA" || n === "SELECT" || t.isContentEditable;
		}
		function M(e) {
			if (!u.value || te(e.target)) return;
			let t = e.shiftKey ? 10 : 1;
			switch (e.key) {
				case "ArrowUp":
					e.preventDefault(), p.value -= t;
					break;
				case "ArrowDown":
					e.preventDefault(), p.value += t;
					break;
				case "ArrowLeft":
					e.preventDefault(), f.value -= t;
					break;
				case "ArrowRight":
					e.preventDefault(), f.value += t;
					break;
			}
		}
		function N() {
			L(!0) !== j && O(), l.value && (m.value === "auto" && (m.value = l.value.offsetWidth || 200), h.value === "auto" && (h.value = l.value.offsetHeight || 100)), u.value = !0, window.addEventListener("keydown", M);
		}
		function P() {
			u.value = !1, window.removeEventListener("keydown", M), Ae.value && Cr(Ae.value);
		}
		function F(e = !1) {
			let t = L(), r = L(!0);
			if (r === t) {
				e || P();
				return;
			}
			Xn();
			let a = !!i.rbox || Wi(i.editableIndex) != null, o = l.value?.getAttribute("data-drag-id"), s = l.value?.getAttribute("data-source-line"), c = l.value?.getAttribute("data-source-file") || pn(l.value);
			fetch("/__sp_edit", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					oldAttrs: a ? r : "__sp_insert__",
					newAttrs: t,
					file: c,
					sourceLine: s ? parseInt(s, 10) : null,
					editableIndex: i.editableIndex,
					slide: n.value,
					dragId: o
				})
			}).then(async (e) => {
				let n = {};
				try {
					n = await e.json();
				} catch {}
				!e.ok || !n.ok ? (console.error("SP edit failed:", e.status, n), Qn(), ne(t)) : Ui(i.editableIndex, t.replace(/^rbox="|"$/g, ""));
			}).catch((e) => {
				console.error("SP edit error:", e), Qn(), ne(t);
			}).finally(() => {
				e || P();
			});
		}
		function I() {
			G.devServer && L(!0) !== L() && F(!0);
		}
		function L(e = !1) {
			return `rbox="${e ? D("x") : Math.round(f.value)}|${e ? D("y") : Math.round(p.value)}|${e ? D("w") : typeof m.value == "number" ? z(m.value) : m.value}|${e ? D("h") : typeof h.value == "number" ? z(h.value) : h.value}|${e ? D("rotate") : Math.round(_.value * 10) / 10}"`;
		}
		function ne(e) {
			navigator.clipboard?.writeText(e).catch(() => {}), alert(`Could not auto-save to source.\n\nCopy this attribute and replace the existing sp-drag rbox attribute manually:\n\n${e}`);
		}
		let R = (e) => typeof e == "number" || /^\d+(\.\d+)?$/.test(e) ? e + "px" : e, z = (e) => Math.round(e), B = (e) => Math.round(e / 20) * 20, V = {
			e: ["w"],
			s: ["h"],
			w: ["x", "w"],
			n: ["y", "h"],
			ne: [
				"y",
				"h",
				"w"
			],
			nw: [
				"x",
				"y",
				"w",
				"h"
			],
			se: ["w", "h"],
			sw: [
				"x",
				"w",
				"h"
			]
		}, re = r(() => ({
			position: "absolute",
			left: R(f.value),
			top: R(p.value),
			width: R(m.value),
			height: R(h.value),
			transform: _.value ? `rotate(${_.value}deg)` : void 0
		})), U = !1, ie = 0, ae = 0, oe = 0, se = 0;
		function W(e) {
			return "touches" in e ? {
				clientX: e.touches[0].clientX,
				clientY: e.touches[0].clientY
			} : {
				clientX: e.clientX,
				clientY: e.clientY
			};
		}
		let ce = 0;
		function le(e) {
			if (e.preventDefault(), xr() && !u.value && Ae.value && (Sr(Ae.value), hr()), u.value) {
				q(e);
				return;
			}
			let t = Date.now();
			if (t - ce < 300) {
				Ae.value && Sr(Ae.value), ce = 0;
				return;
			}
			ce = t;
		}
		function ue(e) {
			e.preventDefault(), xr() && !u.value && Ae.value && (Sr(Ae.value), hr()), u.value && q(e);
		}
		function K() {
			U && (U = !1, document.removeEventListener("mousemove", de), document.removeEventListener("mouseup", K), document.removeEventListener("touchmove", de), document.removeEventListener("touchend", K), cr(), I());
		}
		function q(e) {
			ke(), sr(), U = !0;
			let { clientX: t, clientY: n } = W(e);
			ie = t, ae = n, oe = f.value, se = p.value, document.addEventListener("mousemove", de), document.addEventListener("mouseup", K), document.addEventListener("touchmove", de, { passive: !1 }), document.addEventListener("touchend", K);
		}
		function de(e) {
			if (!U) return;
			e.preventDefault();
			let t = b(), { clientX: n, clientY: r } = W(e), i = (n - ie) / t, a = (r - ae) / t;
			f.value = z(oe + i), p.value = z(se + a);
		}
		let fe = !1, pe = "", me = 0, he = 0, ge = 0, _e = 0, ve = 0, ye = 0;
		function be() {
			fe && (fe = !1, document.removeEventListener("mousemove", xe), document.removeEventListener("mouseup", be), document.removeEventListener("touchmove", xe), document.removeEventListener("touchend", be), cr(), I());
		}
		function J(e, t) {
			if (!u.value) return;
			ke(), sr(), fe = !0;
			let { clientX: n, clientY: r } = W(e);
			pe = t, me = n, he = r, ge = f.value, _e = p.value, ve = v(m.value), ye = v(h.value), document.addEventListener("mousemove", xe), document.addEventListener("mouseup", be), document.addEventListener("touchmove", xe, { passive: !1 }), document.addEventListener("touchend", be);
		}
		function xe(e) {
			if (!fe) return;
			e.preventDefault();
			let t = b(), { clientX: n, clientY: r } = W(e), i = (n - me) / t, a = (r - he) / t, o = ge, s = _e, c = ve, l = ye;
			switch (pe) {
				case "n":
					s = _e + a, l = ye - a;
					break;
				case "s":
					l = ye + a;
					break;
				case "e":
					c = ve + i;
					break;
				case "w":
					o = ge + i, c = ve - i;
					break;
				case "ne":
					s = _e + a, l = ye - a, c = ve + i;
					break;
				case "nw":
					o = ge + i, s = _e + a, c = ve - i, l = ye - a;
					break;
				case "se":
					c = ve + i, l = ye + a;
					break;
				case "sw":
					o = ge + i, c = ve - i, l = ye + a;
					break;
			}
			if (c < 10 && (c = 10), l < 10 && (l = 10), e.shiftKey) for (let e of V[pe]) e === "x" ? o = B(o) : e === "y" ? s = B(s) : e === "w" ? c = B(c) : l = B(l);
			f.value = z(o), p.value = z(s), m.value = z(c), h.value = z(l);
		}
		let Y = !1, Se = 0, Ce = 0, we = 0, Te = 0;
		function Ee() {
			Y && (Y = !1, document.removeEventListener("mousemove", Oe), document.removeEventListener("mouseup", Ee), document.removeEventListener("touchmove", Oe), document.removeEventListener("touchend", Ee), cr(), I());
		}
		function De(e) {
			if (!u.value) return;
			ke(), sr(), Y = !0;
			let t = l.value.getBoundingClientRect(), { clientX: n, clientY: r } = W(e);
			Se = t.left + t.width / 2, Ce = t.top + t.height / 2, we = Math.atan2(r - Ce, n - Se), Te = _.value, document.addEventListener("mousemove", Oe), document.addEventListener("mouseup", Ee), document.addEventListener("touchmove", Oe, { passive: !1 }), document.addEventListener("touchend", Ee);
		}
		function Oe(e) {
			if (!Y) return;
			e.preventDefault();
			let { clientX: t, clientY: n } = W(e), r = Math.atan2(n - Ce, t - Se) - we, i = Te + 180 / Math.PI * r;
			e.shiftKey && (i = Math.round(i / 15) * 15), _.value = Math.round(i * 10) / 10;
		}
		function ke() {
			K(), be(), Ee();
		}
		O();
		let Ae = k(null);
		return C(() => {
			l.value && (Ae.value = {
				el: l.value,
				index: i.editableIndex,
				slide: n.value,
				begin: N,
				saveAndEnd: F
			}, vr(Ae.value), !i.rbox && Wi(i.editableIndex) == null && O(), Er(Ae.value));
		}), w(() => {
			u.value && L(!0) !== L() && F(), Ae.value && yr(Ae.value.el);
		}), (n, r) => (E(), s("div", {
			ref_key: "el",
			ref: l,
			class: y(["sp-drag", { "sp-drag-editing": u.value }]),
			style: x(re.value),
			onMousedown: ue,
			onTouchstart: le,
			"data-debug": t.editableIndex
		}, [c("div", { class: y(["sp-drag-content", { "sp-drag-content-blocked": u.value }]) }, [ee(n.$slots, "default", {}, void 0, !0)], 2), u.value ? (E(), s("div", Jo, [
			r[0] ||= c("div", { class: "sp-drag-edit-border" }, null, -1),
			(E(), s(e, null, A(d, (e) => c("div", {
				key: e,
				class: y(["sp-drag-handle", "sp-handle-" + e]),
				onMousedown: H((t) => J(t, e), ["stop"]),
				onTouchstart: H((t) => J(t, e), ["stop", "prevent"])
			}, null, 42, Yo)), 64)),
			r[1] ||= c("div", { class: "sp-drag-rotate-line" }, null, -1),
			c("div", {
				class: "sp-drag-rotate-handle",
				onMousedown: H(De, ["stop"]),
				onTouchstart: H(De, ["stop", "prevent"])
			}, null, 32)
		])) : o("", !0)], 46, qo));
	}
}), [["__scopeId", "data-v-582bb636"]]), Qo = ["src", "alt"], $o = {
	key: 1,
	class: "sp-img-loading"
}, es = /*#__PURE__*/ Li(/* @__PURE__ */ p({
	__name: "SpImg",
	props: {
		src: {},
		alt: { default: "" }
	},
	setup(e) {
		let t = e, n = k("");
		async function r() {
			let e = t.src;
			if (!e) {
				n.value = "";
				return;
			}
			if (e.startsWith("data:") || e.startsWith("blob:")) {
				n.value = e;
				return;
			}
			if (e.match(/\.svg(\?|#|$)/i)) {
				let t = Be(e);
				if (t.value) {
					n.value = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(t.value)}`;
					return;
				}
				try {
					if (await He(e), t.value) {
						n.value = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(t.value)}`;
						return;
					}
				} catch {}
				n.value = e;
				return;
			}
			let r = Ve(e);
			if (r.value) {
				n.value = r.value;
				return;
			}
			try {
				if (await Ue(e), r.value) {
					n.value = r.value;
					return;
				}
			} catch {}
			n.value = e;
		}
		return R(() => t.src, r, { immediate: !0 }), (t, r) => n.value ? (E(), s("img", {
			key: 0,
			src: n.value,
			alt: e.alt,
			class: y(t.$attrs.class),
			style: x(t.$attrs.style)
		}, null, 14, Qo)) : (E(), s("span", $o, "…"));
	}
}), [["__scopeId", "data-v-bc87c458"]]), ts = /* @__PURE__ */ p({
	__name: "SpStep",
	props: {
		from: {},
		to: {},
		until: {},
		only: {},
		hide: { type: Boolean },
		animation: {}
	},
	setup(e) {
		let t = e, n = I();
		return C(() => {
			v(() => {
				let e = n.default?.() ?? [];
				for (let n of e) if (typeof n == "object" && n.el && n.el.nodeType === 1) {
					let e = n.el;
					if (t.from !== void 0 && e.setAttribute("data-sp-step-from", String(t.from)), t.to !== void 0 && e.setAttribute("data-sp-step-to", String(t.to)), t.until !== void 0) {
						let n = typeof t.until == "string" ? parseInt(t.until, 10) : t.until;
						e.setAttribute("data-sp-step-to", String(n - 1));
					}
					if (t.only !== void 0) {
						let n = typeof t.only == "string" ? parseInt(t.only, 10) : t.only;
						e.setAttribute("data-sp-step-from", String(n)), e.setAttribute("data-sp-step-to", String(n));
					}
					t.hide && e.setAttribute("data-sp-step-hide", ""), t.animation && e.setAttribute("data-sp-step-animation", t.animation);
					break;
				}
			});
		}), (e, t) => ee(e.$slots, "default");
	}
}), ns = /* @__PURE__ */ p({
	__name: "SpStyle",
	props: {
		css: { default: "" },
		scope: { default: "" }
	},
	setup(e) {
		let t = e, n = g("slideNum", void 0), r = I(), i = k(null);
		function a() {
			return t.css ? t.css : (r.default?.() ?? []).map((e) => {
				let t = e.children;
				return typeof t == "string" ? t : Array.isArray(t) ? t.map((e) => typeof e == "string" ? e : "").join("") : "";
			}).join("");
		}
		function o(e) {
			let r = n?.value;
			return t.scope === "global" || r === void 0 ? `@layer sp-global { ${e} }` : `@layer sp-slide { @scope (.sp-slide-${r}) { ${e} } }`;
		}
		return C(() => {
			let e = a();
			if (!e) return;
			let r = document.createElement("style"), s = n?.value;
			r.setAttribute("data-sp-style", t.scope === "global" || s === void 0 ? "global" : `slide-${s}`), r.textContent = o(e), document.head.appendChild(r), i.value = r;
		}), w(() => {
			i.value?.remove();
		}), (e, t) => null;
	}
});
//#endregion
//#region src/composables/useSlideTree.ts
function rs(e) {
	return { tree: r(() => {
		let t = [];
		for (let n = 0; n < e.value.length; n++) {
			let r = e.value[n];
			if (r.noToc) continue;
			let i = document.createElement("div");
			i.innerHTML = r.html, i.querySelectorAll("h1,h2,h3").forEach((e) => {
				let i = e.textContent?.trim();
				i && t.push({
					slideIndex: n,
					slideNum: r.num,
					level: parseInt(e.tagName[1], 10),
					text: i
				});
			});
		}
		return t;
	}) };
}
//#endregion
//#region src/components/SpToc.vue?vue&type=script&setup=true&lang.ts
var is = {
	key: 0,
	class: "sp-toc"
}, as = {
	key: 0,
	class: "sp-toc-section"
}, os = ["onClick"], ss = { class: "sp-toc-text" }, cs = /* @__PURE__ */ p({
	__name: "SpToc",
	props: {
		start: { default: 2 },
		end: { default: 999 },
		highlight: { default: 0 },
		context: {
			type: Boolean,
			default: !1
		}
	},
	setup(t) {
		let n = t, i = (e) => {
			let t = typeof e == "string" ? parseInt(e, 10) : e;
			if (isNaN(t)) throw Error(`Invalid number: ${e}`);
			return t;
		}, a = g("slides"), l = g("slideIndex"), u = g("goTo"), { tree: d } = rs(r(() => a.value)), f = r(() => l.value + i(n.highlight)), p = r(() => {
			let e = d.value, t = e.filter((e) => e.level >= i(n.start) && e.level <= i(n.end));
			if (i(n.start) > 1) {
				let r = i(n.start) - 1, a = f.value, o = e.slice().reverse().find((e) => e.level === r && e.slideIndex <= a);
				if (!o) console.warn(`[sp-toc] no h${r} before slide ${a + 1}, showing all`);
				else {
					let r = e.filter((e) => e.level < i(n.start)), a = r.indexOf(o), s = o.slideIndex, c = a + 1 < r.length ? r[a + 1].slideIndex : Infinity;
					t = t.filter((e) => e.slideIndex >= s && e.slideIndex < c);
				}
			}
			return t;
		}), m = r(() => {
			if (i(n.start) <= 1) return null;
			let e = d.value, t = i(n.start) - 1, r = f.value;
			return e.slice().reverse().find((e) => e.level === t && e.slideIndex <= r) ?? null;
		});
		return (t, r) => p.value.length ? (E(), s("nav", is, [ee(t.$slots, "default", {
			items: p.value,
			currentIndex: F(l).value,
			goTo: F(u),
			activeSection: m.value
		}, () => [n.context && m.value ? (E(), s("div", as, M(m.value.text), 1)) : o("", !0), c("ol", null, [(E(!0), s(e, null, A(p.value, (e) => (E(), s("li", {
			key: e.slideIndex,
			class: y(["sp-toc-h" + e.level, { "sp-toc-active": e.slideIndex === f.value }]),
			onClick: (t) => F(u)(e.slideIndex)
		}, [c("span", ss, M(e.text), 1)], 10, os))), 128))])])])) : o("", !0);
	}
}), ls = 1, us = {
	"": 1,
	px: 1,
	cm: 96 / 2.54,
	mm: 96 / 10 / 2.54,
	Q: 96 / 40 / 2.54,
	in: 96,
	pc: 96 / 6,
	pt: 96 / 72
};
function ds(e) {
	if (!e) return 0;
	let t = e.match(/^([\d.]+)(\w*)$/);
	return t ? parseFloat(t[1]) * (us[t[2]] ?? 1) : 0;
}
var fs = (e) => {
	let t = e.querySelector("svg");
	if (!t || t.getAttribute("viewBox")) return;
	let n = ds(t.getAttribute("width")), r = ds(t.getAttribute("height"));
	n && r && (t.setAttribute("viewBox", `0 0 ${n} ${r}`), t.removeAttribute("width"), t.removeAttribute("height"));
}, ps = (e) => {
	e.querySelectorAll("[*|href]:not([href])").forEach((e) => {
		let t = e.getAttributeNS("http://www.w3.org/1999/xlink", "href");
		t && (e.setAttribute("href", t), e.removeAttributeNS("http://www.w3.org/1999/xlink", "href"));
	});
}, ms = (e) => {
	let t = {}, n = {};
	e.querySelectorAll("*").forEach((e) => {
		let r = e.id;
		r && (t[r] = e);
		for (let t of [
			"clip-path",
			"color-profile",
			"fill",
			"filter",
			"marker-start",
			"marker-mid",
			"marker-end",
			"mask",
			"stroke"
		]) {
			let r = e.getAttribute(t);
			if (!r) continue;
			let i = r.trim().match(/^url\(#(.+?)\)$/);
			i && (n[i[1]] ??= []).push({
				el: e,
				attr: t
			});
		}
		let i = e.getAttribute("href")?.trim();
		i?.startsWith("#") && (n[i.slice(1)] ??= []).push({
			el: e,
			attr: "href"
		});
	});
	for (let e in n) {
		let r = t[e];
		if (!r) continue;
		let i = `svgid-${ls++}`;
		r.id = i;
		for (let { el: t, attr: r } of n[e]) {
			let n = t.getAttribute(r);
			t.setAttribute(r, n.replace("#" + e, "#" + i));
		}
	}
}, hs = (e) => {
	e.querySelectorAll("[style]").forEach((e) => {
		let t = e.getAttribute("style");
		t && (t.split(";").forEach((t) => {
			let n = t.trim();
			if (!n || n.startsWith("-")) return;
			let [r, ...i] = n.split(":").map((e) => e.trim());
			r && i.length && e.setAttribute(r, i.join(":"));
		}), e.removeAttribute("style"));
	});
}, gs = [
	fs,
	ps,
	ms,
	hs
], _s = /*#__PURE__*/ Li(/* @__PURE__ */ p({
	__name: "SpSvg",
	props: {
		src: {},
		path: { default: "svg" },
		wrap: {
			type: Boolean,
			default: !1
		},
		width: {},
		height: {}
	},
	setup(e) {
		let t = e, n = r(() => {
			let e = [...gs];
			return t.width != null && e.push((e) => {
				let n = e.querySelector("svg");
				n && n.setAttribute("width", String(t.width));
			}), t.height != null && e.push((e) => {
				let n = e.querySelector("svg");
				n && n.setAttribute("height", String(t.height));
			}), e;
		});
		return (t, r) => e.wrap ? (E(), s("div", _({ key: 0 }, t.$attrs, { class: "sp-svg-wrap" }), [d(Es, {
			src: e.src,
			path: e.path,
			transformers: n.value,
			"no-fix-void": "",
			"no-component": "",
			"no-wrap": ""
		}, null, 8, [
			"src",
			"path",
			"transformers"
		])], 16)) : (E(), a(Es, _({ key: 1 }, t.$attrs, {
			src: e.src,
			path: e.path,
			transformers: n.value,
			"no-fix-void": "",
			"no-component": "",
			"no-wrap": ""
		}), null, 16, [
			"src",
			"path",
			"transformers"
		]));
	}
}), [["__scopeId", "data-v-b75d770e"]]), vs = {
	key: 0,
	class: "sp-slide-source"
}, ys = { class: "sp-slide-source-header" }, bs = ["innerHTML"], xs = /*#__PURE__*/ Li(/* @__PURE__ */ p({
	__name: "SpSlideSource",
	props: {
		for: { default: void 0 },
		transform: {
			type: [Function, null],
			default: null
		}
	},
	setup(e) {
		let t = e, n = g("rawSlideSources"), i = g("slideIndex"), a = r(() => t.for === void 0 ? i.value : t.for), l = k(""), d = 0;
		return R([
			a,
			() => t.transform,
			n
		], async ([e]) => {
			let r = n.value[e];
			if (!r) {
				l.value = "";
				return;
			}
			let i = ++d, a = `<pre><code class="language-html">${(t.transform ? t.transform(r) : r).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</code></pre>`;
			try {
				let e = await yo(a);
				i === d && (l.value = e);
			} catch {
				i === d && (l.value = a);
			}
		}, { immediate: !0 }), (e, t) => l.value ? (E(), s("div", vs, [c("div", ys, [ee(e.$slots, "header", { forSlide: a.value }, () => [u(" Slide " + M(a.value + 1) + " source ", 1)], !0)]), c("div", {
			class: "sp-slide-source-body",
			innerHTML: l.value
		}, null, 8, bs)])) : o("", !0);
	}
}), [["__scopeId", "data-v-8a380df0"]]), Ss = ["data-source-file-push"], Cs = ["innerHTML"], ws = /*@__PURE__*/ p({
	__name: "SpInclude",
	props: {
		src: {},
		path: { default: "" },
		transformers: { default: () => [] },
		noFixVoid: {
			type: Boolean,
			default: !1
		},
		noComponent: {
			type: Boolean,
			default: !1
		},
		noWrap: {
			type: Boolean,
			default: !1
		}
	},
	setup(t) {
		let n = g("contentVersion"), r = g("sp-components", {}), i = f(() => Promise.resolve().then(() => Ts)), o = t, l = k(""), u = k(""), d = te(null), m = k(null);
		w(() => {
			m.value && clearTimeout(m.value);
		});
		function h(e) {
			o.noFixVoid || (e = Jt(e)), e = $t(e);
			let t = document.createElement("div");
			if (t.innerHTML = e, o.path) {
				let e = t.querySelector(o.path);
				if (!e) return "";
				t.innerHTML = "", t.appendChild(e.cloneNode(!0));
			}
			for (let e of o.transformers) e(t);
			return t.innerHTML;
		}
		function y(e) {
			if (!e) {
				d.value = null;
				return;
			}
			d.value = p({
				template: o.noWrap ? `${e}` : `<div class="sp-include">${e}</div>`,
				components: {
					"sp-alternatives": Go,
					"sp-anim": Ko,
					"sp-drag": Zo,
					"sp-img": es,
					"sp-include": i,
					"sp-step": ts,
					"sp-style": ns,
					"sp-toc": cs,
					"sp-svg": _s,
					"sp-slide-source": xs,
					...r
				}
			});
		}
		function x() {
			v(() => {
				n.value++;
			});
		}
		return R(Be(o.src), async (e) => {
			if (e) m.value &&= (clearTimeout(m.value), null), l.value = "", u.value = h(e), o.noComponent || y(u.value), x();
			else if (e === void 0) {
				if (m.value) return;
				m.value = setTimeout(() => {
					d.value = null, m.value = null;
				}, 500);
				try {
					await He(o.src);
				} catch (e) {
					l.value = `${e.message} (src: ${o.src})`, m.value &&= (clearTimeout(m.value), null);
				}
			}
		}, { immediate: !0 }), (n, r) => (E(), s(e, null, [
			c("span", {
				style: { display: "none" },
				"data-source-file-push": t.src
			}, null, 8, Ss),
			l.value ? (E(), s("div", _({ key: 0 }, n.$attrs, { class: "sp-include-error" }), M(l.value), 17)) : o.noComponent ? (E(), s("div", _({ key: 1 }, n.$attrs, {
				class: "sp-include",
				innerHTML: u.value
			}), null, 16, Cs)) : (E(), a(j(d.value), b(_({ key: 2 }, n.$attrs)), null, 16)),
			r[0] ||= c("span", {
				style: { display: "none" },
				"data-source-file-pop": ""
			}, null, -1)
		], 64));
	}
}), Ts = /* @__PURE__ */ U({ default: () => Es }), Es = /*#__PURE__*/ Li(ws, [["__scopeId", "data-v-5429d199"]]), Ds = { class: "sp-bib" }, Os = /* @__PURE__ */ p({
	inheritAttrs: !1,
	__name: "SpBib",
	props: {
		src: {},
		path: {}
	},
	setup(e) {
		return (t, n) => (E(), s("div", Ds, [e.src ? (E(), a(Es, _({
			key: 0,
			src: e.src,
			path: e.path
		}, t.$attrs), null, 16, ["src", "path"])) : ee(t.$slots, "default", {}, void 0, void 0, 1)]));
	}
});
//#endregion
//#region src/composables/styles.ts
function ks(e) {
	let t = [];
	for (let n of Array.from(e.querySelectorAll("style, sp-style"))) {
		let e = (n.getAttribute("scope") ?? "").trim();
		e && e !== "auto" && e !== "global" && console.warn(`style: unknown scope "${e}". Use scope="global", or put the <style> inside an <sp-slide> to scope it (there is no scope="slide").`);
		let r = (n.getAttribute("css") ?? n.textContent ?? "").trim(), i = !!n.closest("sp-slide");
		if (e === "global" || !i) r && t.push(r), n.remove();
		else if (n.tagName.toLowerCase() === "style") {
			let e = document.createElement("sp-style");
			for (let t of Array.from(n.attributes)) t.name === "scope" || t.name === "is-global" || e.setAttribute(t.name, t.value);
			e.hasAttribute("css") || (e.textContent = n.textContent ?? ""), n.replaceWith(e);
		}
	}
	return t;
}
//#endregion
//#region src/plugins/bibPlugins.ts
var As = {
	BIB_SELECTOR: ".sp-bib",
	CITE_SELECTOR: "a[role=\"doc-biblioref\"], .sp-bib-cite",
	HIDDEN_CLASS: "sp-bib-hidden",
	ABSENT_CLASS: "sp-bib-absent",
	EMPTY_CLASS: "sp-bib-empty"
}, js = { patch: (e) => {} };
function Ms(e = {}) {
	let t = Object.assign({}, js, e);
	return {
		name: "bib-compactor",
		activate(e) {
			let n = [...Ls];
			t.patch(n), document.querySelectorAll("script[data-sp-resource=\"biblio.html\"]").forEach((e) => {
				let t = new DOMParser().parseFromString(e.textContent ?? "", "text/html"), r = Array.from(t.body.children[0]?.querySelectorAll("li") ?? []).map((e) => e.textContent), i = t.body.innerHTML;
				for (let [e, t] of n) i = typeof e == "string" ? i.replace(RegExp(e + "([ ,.])", "g"), t + "$1") : i.replace(e, t);
				t.body.innerHTML = i;
				let a = Array.from(t.body.children[0]?.querySelectorAll("li") ?? []);
				r.forEach((e, t) => {
					a[t]?.setAttribute("title", e ?? "");
				}), e.textContent = t.body.innerHTML;
			});
		}
	};
}
function Ns(e = {}) {
	let t = Object.assign({}, As, e);
	return {
		name: "bib-filtering",
		activate(e) {
			e.addSlideRefinement({
				appliesTo: (e) => e.querySelector(t.BIB_SELECTOR) !== null,
				apply: (e) => {
					Fs(t, e);
				}
			});
		}
	};
}
function Ps(e) {
	return e.closest(".sp-anim-hidden, .sp-anim-only") === null;
}
function Fs(e, t) {
	let n = t.querySelectorAll(e.BIB_SELECTOR);
	if (n.length === 0) return;
	let r = /* @__PURE__ */ new Set(), i = /* @__PURE__ */ new Set();
	t.querySelectorAll(e.CITE_SELECTOR).forEach((e) => {
		let t = e.getAttribute("href");
		if (!t?.startsWith("#")) return;
		let n = t.slice(1);
		r.add(n), Ps(e) && i.add(n);
	}), n.forEach((t) => Is(e, t, i, r));
}
function Is(e, t, n, r) {
	let i = 0;
	t.querySelectorAll("li").forEach((t) => {
		let a = t.getAttribute("id");
		a !== null && n.has(a) ? (t.classList.remove(e.HIDDEN_CLASS, e.ABSENT_CLASS), i++) : (t.classList.add(e.HIDDEN_CLASS), t.classList.toggle(e.ABSENT_CLASS, a === null || !r.has(a)));
	}), t.classList.toggle(e.EMPTY_CLASS, i === 0);
}
var Ls = [
	[
		"IEEE Transactions on Pattern Analysis and Machine Intelligence",
		"TPAMI",
		"venue"
	],
	[
		"Association for the Advancement of Artificial Intelligence",
		"AAAI",
		"venue"
	],
	[
		"International Joint Conference on Artificial Intelligence",
		"IJCAI",
		"venue"
	],
	[
		"Conference on Computer Vision and Pattern Recognition",
		"CVPR",
		"venue"
	],
	[
		"International Conference on Learning Representations",
		"ICLR",
		"venue"
	],
	[
		"Advances in Neural Information Processing Systems",
		"NeurIPS",
		"venue"
	],
	[
		"International Conference on Machine Learning",
		"ICML",
		"venue"
	],
	[
		"European Conference on Machine Learning",
		"ECML",
		"venue"
	],
	[
		"European Conference on Computer Vision",
		"ECCV",
		"venue"
	],
	[
		"Neural Information Processing Systems",
		"NeurIPS",
		"venue"
	],
	[
		"Journal of Machine Learning Research",
		"JMLR",
		"venue"
	],
	[
		"Artificial Intelligence",
		"AI",
		"word"
	],
	[
		"Proceedings of the",
		"Proc.",
		"word"
	],
	[
		"Transactions",
		"Trans.",
		"word"
	],
	[
		"Conference",
		"Conf.",
		"word"
	],
	[
		"International",
		"Int.",
		"word"
	],
	[
		"Applications",
		"Appl.",
		"word"
	],
	[
		"Mathematical",
		"Math.",
		"word"
	],
	[
		"Engineering",
		"Eng.",
		"word"
	],
	[
		"Letters on",
		"Lett.",
		"word"
	],
	[
		"National",
		"Nat.",
		"word"
	],
	[
		"Physical",
		"Phys.",
		"word"
	],
	[
		"Academy",
		"Acad.",
		"word"
	]
];
//#endregion
//#region src/plugins/mathPlugins.ts
function Rs() {
	return {
		name: "math-token-class",
		activate(e) {
			e.addSlideRefinement({
				appliesTo(e) {
					return !!e.querySelector("math mtext");
				},
				apply(e) {
					e.querySelectorAll("mtext").forEach((e) => {
						let t = e.textContent?.trim() ?? "";
						if (!t.startsWith("class:")) return;
						let n = t.replace(/^class: */, "");
						e.style.fontSize = "0", e.setAttribute("class", n);
					});
				}
			});
		}
	};
}
//#endregion
//#region src/plugins/components/rect.ts
function zs(e, t) {
	let n = parseFloat((e ?? "").trim());
	return Number.isFinite(n) ? n : t;
}
function Bs(e) {
	let t = (e ?? "").split("|");
	return {
		x: zs(t[0], 0),
		y: zs(t[1], 0),
		w: zs(t[2], 200),
		h: zs(t[3], 100),
		rotate: zs(t[4], 0)
	};
}
function Vs(e) {
	return {
		position: "absolute",
		left: `${e.x}px`,
		top: `${e.y}px`,
		width: `${e.w}px`,
		height: `${e.h}px`,
		...e.rotate ? { transform: `rotate(${e.rotate}deg)` } : {}
	};
}
function Hs(e) {
	return typeof e == "number" || /^\d+(\.\d+)?$/.test(String(e)) ? `${e}px` : String(e);
}
//#endregion
//#region src/plugins/components/TextBox.vue
var Us = { class: "sp-text-box-layer" }, Ws = /*#__PURE__*/ Li({
	__name: "TextBox",
	props: {
		box: {
			type: String,
			default: "100|100|400|120"
		},
		text: {
			type: String,
			default: "Text box"
		},
		color: {
			type: String,
			default: ""
		},
		bg: {
			type: String,
			default: ""
		},
		fontSize: {
			type: [Number, String],
			default: 40
		},
		radius: {
			type: [Number, String],
			default: 16
		}
	},
	setup(e) {
		let t = e, n = r(() => ({
			...Vs(Bs(t.box)),
			background: t.bg || "var(--sp-bg-2)",
			color: t.color || "var(--sp-text)",
			borderRadius: Hs(t.radius)
		})), i = r(() => ({ fontSize: Hs(t.fontSize) }));
		return (t, r) => (E(), s("div", Us, [c("div", {
			class: "sp-text-box",
			"data-rect": "box",
			style: x(n.value)
		}, [c("span", {
			class: "sp-text-box-label",
			style: x(i.value)
		}, M(e.text), 5)], 4)]));
	}
}, [["__scopeId", "data-v-3002a8a8"]]);
//#endregion
//#region src/plugins/textBoxPlugin.ts
Ws.__spEdit = {
	box: {
		kind: "rect",
		label: "box"
	},
	text: {
		kind: "string",
		label: "text"
	},
	color: {
		kind: "color",
		label: "text color"
	},
	bg: {
		kind: "color",
		label: "background"
	},
	fontSize: {
		kind: "range",
		min: 10,
		max: 120,
		step: 1,
		label: "font size (px)"
	},
	radius: {
		kind: "range",
		min: 0,
		max: 80,
		step: 1,
		label: "corner radius (px)"
	}
};
function Gs() {
	return {
		name: "text-box",
		activate(e) {
			e.registerComponent("text-box", Ws), e.addChunklet({
				name: "TextBox",
				kind: "html",
				params: [
					"x",
					"y",
					"w",
					"h"
				],
				html: "<text-box box=\"$x|$y|$w|$h|0\" text=\"Text box\"></text-box>"
			}), e.addChunklet({
				name: "TextBox (typst)",
				kind: "typst",
				params: [
					"x",
					"y",
					"w",
					"h"
				],
				html: "#c(\"text-box\", box: \"$x|$y|$w|$h|0\", text: \"Text box\")"
			});
		}
	};
}
//#endregion
//#region src/plugins/plugins.ts
function Ks(e) {
	switch (e) {
		case "default": return [
			Ns(),
			Ms(),
			Rs(),
			Gs()
		];
		default: throw Error(`Unknown plugin set: ${e}`);
	}
}
//#endregion
//#region src/plugins/registry.ts
var qs = {
	"bib-filtering": Ns,
	"bib-compactor": Ms,
	"math-token-class": Rs,
	"text-box": Gs
}, Js = {
	"sp-alternatives": Go,
	"sp-anim": Ko,
	"sp-drag": Zo,
	"sp-img": es,
	"sp-include": Es,
	"sp-svg": _s,
	"sp-step": ts,
	"sp-style": ns,
	"sp-toc": cs,
	"sp-slide-source": xs,
	"sp-bib": Os
};
function Ys(e) {
	return typeof e == "string" ? document.querySelector(e) : e ?? null;
}
function Xs(e) {
	let t = e.trim();
	if (!t) return {};
	try {
		let e = JSON.parse(t);
		if (e && typeof e == "object" && !Array.isArray(e)) return {
			css: e.css,
			js: e.js,
			jsMounted: e["js-mounted"] ?? e.jsMounted
		};
	} catch {
		console.warn("sp-init: could not parse payload", e.slice(0, 80));
	}
	return {};
}
function Zs(e) {
	if (!e || !e.trim()) return;
	let t = document.createElement("script");
	t.textContent = e, (document.head ?? document.documentElement).appendChild(t), t.remove();
}
function Qs(e) {
	if (!e || !e.trim()) return;
	let t = document.createElement("style");
	t.textContent = `@layer sp-global { ${e} }`, document.head.appendChild(t), K.add(t);
}
function $s(e) {
	let t = document.documentElement;
	Array.from(t.classList).filter((e) => e.startsWith("theme-")).forEach((e) => t.classList.remove(e)), t.classList.add("theme-" + e.replace(/[^a-zA-Z0-9_-]/g, ""));
}
function ec(e) {
	let t = document.documentElement;
	e.forEach((e) => e.startsWith("!") ? t.classList.remove(e.substring(1)) : t.classList.add(e));
}
function tc(e) {
	if (!e || typeof e != "object") return;
	let t = document.documentElement.style;
	for (let [n, r] of Object.entries(e)) {
		if (r === void 0) continue;
		let e = n.startsWith("--") ? n : `--${n.startsWith("sp-") ? "" : "sp-"}${n}`;
		r === null ? t.removeProperty(e) : t.setProperty(e, String(r));
	}
}
function nc() {
	let e = document.getElementById("sp-presentation");
	if (!e) return {};
	let t = {}, n = (t) => {
		let n = e.getAttribute(t);
		return n ? parseInt(n, 10) : void 0;
	}, r = n("data-design-width"), i = n("data-design-height");
	r !== void 0 && i !== void 0 && (t.designWidth = r, t.designHeight = i);
	let a = e.getAttribute("data-author");
	a !== null && (t.author = a);
	let o = n("data-seed");
	o !== void 0 && (t.seed = o);
	let s = e.getAttribute("data-theme");
	s !== null && s && (t.theme = s);
	let c = e.getAttribute("data-transition");
	c !== null && c && (t.transition = c);
	let l = n("data-transition-duration");
	l !== void 0 && (t.transitionDuration = l);
	let u = e.getAttribute("data-presenter");
	u !== null && (t.presenter = u === "" || u === "true" || u === "1");
	let d = e.getAttribute("data-sp-init");
	if (d) try {
		let e = JSON.parse(d);
		e && typeof e == "object" && !Array.isArray(e) && Object.assign(t, e);
	} catch {
		console.warn("sp-init: could not parse data-sp-init attribute on #sp-presentation");
	}
	return t;
}
async function rc(e = {}) {
	let t = Oe(), n = t ? Xs(J(t)) : {};
	Zs(n.js), Qs(n.css);
	let r = {
		...xe(nc(), De()),
		...e
	}, { el: a, transition: o, transitionDuration: s, designWidth: c, designHeight: l, author: u, components: d, seed: f, cacheIgnore: p, plugins: m, activate: h, theme: g, variants: _, presenter: y } = r, b = r.slides, x = ht().map((e) => e.tag);
	qt([.../* @__PURE__ */ new Set([...Object.keys(d ?? {}), ...x])]), g && $s(String(g)), _ && ec(typeof _ == "string" ? _.split(" ") : _);
	let S = r["tab-title"] || r.tabTitle || r.title;
	S && (document.title = String(S)), tc(r["css-vars"] ?? r.cssVars);
	let C = Te(), w;
	if (m) w = [...m];
	else if (C.length > 0) {
		w = [];
		let e = /* @__PURE__ */ new Set();
		for (let t of C) {
			if (e.has(t.name)) continue;
			if (e.add(t.name), t.name === "#default") {
				for (let t of Ks("default")) e.has(t.name) || (e.add(t.name), w.push(t));
				continue;
			}
			let n = qs[t.name];
			if (!n) {
				console.warn(`sp-plugins: unknown plugin "${t.name}", skipping`);
				continue;
			}
			w.push(n(t.options));
		}
	} else w = Ks("default");
	if (h) {
		let e = h;
		typeof h == "string" && (e = Function("api", h)), w.unshift({
			name: "__user__",
			order: 100,
			activate: e
		});
	}
	let T = w.sort((e, t) => (e.order ?? 0) - (t.order ?? 0));
	for (let e of T) await Bt.register(e);
	let E = [.../* @__PURE__ */ new Set([...x, ...Object.keys(Bt._customComponents)])];
	at(E);
	let D = {}, O = null, A = [], ee = [], j = Ce();
	if (j.trim()) {
		let e = await fn(j);
		Bi.value = e, A.push(...ce(e));
		let t = en($t(Jt(e), E));
		O = document.createElement("div"), O.innerHTML = t, ee = ks(O);
	}
	b || O && (b = W(O), o && b.forEach((e) => {
		e.transition === "" && (e.transition = o);
	})), O && se(O, D);
	let te = we().flatMap((e) => Vn(e));
	G.chunkletDefs = Hn([...G.chunkletDefs, ...te]), document.querySelectorAll("script[data-sp-resource]").forEach((e) => {
		let t = e.getAttribute("data-sp-resource"), n = J(e).trim();
		!t || !n || ((e.getAttribute("data-sp-resource-kind") ?? "text") === "binary" ? Ve(t).value = n : Be(t).value = n);
	});
	let M = [];
	function N() {
		M.forEach((e) => e.remove()), M = [];
	}
	function P(e) {
		N();
		for (let t of e) {
			if (!t) continue;
			let e = document.createElement("style");
			e.textContent = `@layer sp-global { ${t} }`, document.head.appendChild(e), M.push(e), K.add(e);
		}
	}
	if (p && Ie(p), O) {
		P(ee);
		let e = [];
		O.querySelectorAll("sp-include").forEach((t) => {
			let n = t.getAttribute("src");
			n && e.push(He(n));
		});
		let t = /* @__PURE__ */ new Set();
		O.querySelectorAll("img[src]").forEach((e) => {
			let n = e.getAttribute("src");
			n && !n.startsWith("data:") && !n.startsWith("blob:") && t.add(n);
		}), O.querySelectorAll("sp-img[src]").forEach((e) => {
			let n = e.getAttribute("src");
			n && !n.startsWith("data:") && !n.startsWith("blob:") && t.add(n);
		}), t.forEach((t) => {
			t.match(/\.svg(\?|#|$)/i) ? e.push(He(t)) : e.push(Ue(t));
		}), await Promise.all(e);
	}
	let F = {
		...Js,
		...d
	}, I = Ys(a) ?? document.getElementById("sp-presentation") ?? document.getElementById("app") ?? document.body, L = new URLSearchParams(window.location.search), ne = y ?? L.has("presenter");
	Object.assign(ue, {
		transition: o,
		transitionDuration: s,
		designWidth: c,
		designHeight: l,
		author: u,
		seed: f,
		theme: g,
		raw: D,
		el: "#app"
	});
	function R(e) {
		return window.location.search.match(`[?]${e}($|[?])`);
	}
	let z = R("print") ? R("steps") ? "steps" : "slides" : !1, B = i(Wo, {
		slides: b,
		rawSlideSources: A,
		transition: o,
		transitionDuration: s,
		designWidth: c,
		designHeight: l,
		author: u,
		seed: f,
		raw: D,
		components: F,
		presenter: ne,
		print: z
	});
	B.config.globalProperties.$sp = G, B.provide("sp-api", G), B.provide("sp-registry", Bt);
	let V = k(0);
	B.provide("liveUpdatesCount", V);
	let H = await gt();
	for (let [e, t] of Object.entries(H)) B.component(e, t), tt(e, t);
	for (let [e, t] of Object.entries(Bt._customComponents)) B.component(e, t), tt(e, t);
	typeof globalThis < "u" && (globalThis.__sp__ = G);
	let re = B.mount(I);
	if (Zs(n.jsMounted), B.use = async (e) => {
		await Bt.register(e);
		for (let [e, t] of Object.entries(Bt._customComponents)) B.component(e, t);
		return re.rebuildKeymap(), B;
	}, typeof EventSource < "u") {
		let e = new EventSource("/__sp_events");
		e.addEventListener("reload", () => {
			V.value++;
			try {
				sessionStorage.setItem("sp-live-overview", G.overview ? "1" : "0");
			} catch {}
			Zn(!0), window.location.reload();
		}), e.addEventListener("update", (e) => {
			V.value++;
			let t = (e.data ?? "").trim();
			t ? qe(t) : Ke();
			let n = window.location.href.substring(0, window.location.href.length - window.location.hash.length);
			fetch(n + "?_=" + Date.now()).then((e) => e.text()).then((e) => {
				let t = Ae(e);
				if (t.length) {
					let e = t.join("\n");
					(async () => {
						let t = await fn(e);
						Wt();
						let n = document.createElement("div");
						n.innerHTML = en($t(Jt(t), E)), P(ks(n)), re.updateSlides?.(n.innerHTML), await v(), Mr(document.body), await v(), Mr(document.body), Zn();
					})().catch(() => {});
				}
			}).catch(() => {});
		}), e.addEventListener("connected", () => {
			G.devServer = !0;
		}, { once: !0 }), e.addEventListener("typst-error", (e) => {
			Wt();
			try {
				let t = JSON.parse(e.data ?? "{}"), n = document.querySelector("#sp-presentation")?.getAttribute("data-sp-filepath"), r = [];
				if (Array.isArray(t)) r = t;
				else if (t && typeof t == "object") {
					let e = t, i = n ? e[n] : null;
					r = Array.isArray(i) ? i : n ? [] : Object.values(e);
				}
				for (let e of r) typeof e == "string" && e && Ut(e);
			} catch {}
		});
	}
	return B.export = mo, B;
}
//#endregion
export { Go as SpAlternatives, Ko as SpAnim, Os as SpBib, Zo as SpDrag, es as SpImg, Es as SpInclude, Wo as SpPresentation, pa as SpSlide, xs as SpSlideSource, ns as SpStyle, _s as SpSvg, cs as SpToc, fs as addViewBox, kn as bind, Gn as chunkPlacementMode, An as createDefaultKeymap, rc as createSlidesPurryst, gs as defaultTransformers, Vt as definePlugin, mo as exportStandalone, ms as idRewrite, zt as injectStyle, be as listAnimActionTypes, ve as listAnimCommands, ln as maybeProcessed, q as parseArgs, Un as parseChunklets, Vn as parseChunkletsFromText, W as parseElementToSlides, sn as processSlideHtml, ye as registerAnimActionType, _e as registerAnimCommand, Bt as registry, zn as resetConfig, G as spApi, hs as styleToAttributes, Wn as substituteParams, Fa as useElementScale, On as useKeymap, jn as useNavigation, Mn as usePresenter, Nn as useScale, rs as useSlideTree, le as useSlides, cn as useSteps, Rn as useStorage, ps as xlinkRewrite };
