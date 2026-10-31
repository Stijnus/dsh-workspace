window.__ModuleLoader__.load({
	id: "dsh-sidebar-hello",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		// The shell seeds this module table; `react` is a baseline entry, so a
		// plugin bundle never ships its own copy.
		const React = require("react");
		const h = React.createElement;

		/**
		 * Services this browser plugin waits for before `apply` runs. The slot
		 * registry is a service, not a global: without it `ctx.slots` is absent.
		 */
		const inject = ["slots"];

		/** Id shared by the sidebar row and the panel it opens. */
		const PANEL_ID = "sidebar-hello";

		const styles = {
			icon: { display: "block" },
			page: {
				boxSizing: "border-box",
				height: "100%",
				overflowY: "auto",
				padding: "32px 36px 48px",
				color: "var(--dsw-alias-label-primary)",
			},
			inner: {
				display: "flex",
				flexDirection: "column",
				gap: "16px",
				maxWidth: "760px",
			},
			title: { margin: 0, fontSize: "20px", fontWeight: 600, lineHeight: "28px" },
			body: {
				margin: 0,
				fontSize: "14px",
				lineHeight: "22px",
				color: "var(--dsw-alias-label-secondary, var(--dsw-alias-label-primary))",
			},
			card: {
				display: "flex",
				alignItems: "center",
				justifyContent: "space-between",
				gap: "16px",
				padding: "16px 18px",
				border: "0.5px solid var(--dsw-alias-border-l2)",
				borderRadius: "10px",
			},
			caption: {
				margin: 0,
				fontSize: "13px",
				lineHeight: "20px",
				color: "var(--dsw-alias-label-tertiary)",
			},
			count: {
				margin: 0,
				fontSize: "22px",
				fontWeight: 600,
				lineHeight: "30px",
				fontVariantNumeric: "tabular-nums",
			},
			button: {
				font: "inherit",
				fontSize: "13px",
				lineHeight: "20px",
				padding: "6px 12px",
				borderRadius: "8px",
				border: "0.5px solid var(--dsw-alias-border-l2)",
				background: "transparent",
				color: "var(--dsw-alias-label-primary)",
				cursor: "pointer",
			},
			code: {
				margin: 0,
				fontSize: "12px",
				lineHeight: "18px",
				color: "var(--dsw-alias-label-tertiary)",
			},
		};

		/**
		 * Sidebar row icon. The sidebar renders this component with the icon size
		 * of the current layout, so accept `size` rather than hard-coding it.
		 */
		function HelloIcon({ size }) {
			const pixels = typeof size === "number" && size > 0 ? size : 20;
			return h(
				"svg",
				{
					width: pixels,
					height: pixels,
					viewBox: "0 0 20 20",
					fill: "none",
					stroke: "currentColor",
					strokeWidth: 1.4,
					strokeLinecap: "round",
					strokeLinejoin: "round",
					"aria-hidden": true,
					style: styles.icon,
				},
				h("path", { d: "M9 3.5l1.55 3.95L14.5 9l-3.95 1.55L9 14.5 7.45 10.55 3.5 9l3.95-1.55L9 3.5z" }),
				h("circle", { cx: "15.5", cy: "14.5", r: "1.1" }),
			);
		}

		/** The panel the sidebar row opens. */
		function HelloPanel() {
			const [count, setCount] = React.useState(0);
			return h(
				"div",
				{ style: styles.page },
				h(
					"div",
					{ style: styles.inner },
					h("h1", { style: styles.title }, "Hello from your plugin"),
					h(
						"p",
						{ style: styles.body },
						"This panel, and the sidebar row that opens it, come from an ordinary third-party package. It is not built into DSH: the package declares a client half, the Host serves it, and the browser registers it into two slots - sidebar.panellist for the row, and main for this page.",
					),
					h(
						"div",
						{ style: styles.card },
						h(
							"div",
							null,
							h("p", { style: styles.caption }, "React state inside the plugin"),
							h("p", { style: styles.count, "aria-live": "polite" }, String(count)),
						),
						h(
							"button",
							{
								type: "button",
								style: styles.button,
								onClick: () => setCount((value) => value + 1),
							},
							"Increment",
						),
					),
					h("p", { style: styles.code }, "panel id: " + PANEL_ID),
				),
			);
		}

		/**
		 * Browser plugin body.
		 * `slots.inject` waits for the slot to be declared, so load order against
		 * ui-sidebar and ui-layout does not matter.
		 * @param ctx - the browser plugin context.
		 */
		function apply(ctx) {
			ctx.slots.inject("sidebar.panellist", () =>
				ctx.slots.register(
					{
						name: "sidebar.panellist",
						id: PANEL_ID,
						order: 10,
						label: "Hello",
					},
					HelloIcon,
				),
			);
			ctx.slots.inject("main", () =>
				ctx.slots.register(
					{
						name: "main",
						key: PANEL_ID,
					},
					HelloPanel,
				),
			);
		}

		exports.PANEL_ID = PANEL_ID;
		exports.HelloIcon = HelloIcon;
		exports.HelloPanel = HelloPanel;
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	},
});
