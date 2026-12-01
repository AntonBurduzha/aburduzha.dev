---
title: 'A Plugin Slots Dashboard for Installation Limitter'
description: 'I added a dashboard to Installation Limitter, an Obsidian plugin by Arthur Kh that makes you earn plugin slots by writing notes.'
published: 2026-11-27
draft: false
tags: ['typescript', 'obsidian', 'open source']
---

Obsidian has a plugin for almost everything, and that's the trap. An evening of installing and tuning plugins feels productive, and at the end of it you haven't written a single note.

Installation Limitter is a small plugin by Arthur Kh that makes you earn your plugins. I didn't write it. I found it, liked the idea, and added the part I missed: a dashboard in its settings that shows where you stand. Arthur merged my pull request on November 27, 2026, the dashboard shipped in 1.0.5, and the current version is 1.0.6.

![Four screenshots of the dashboard and the blocked Browse button: free slots, every slot used, over the limit, and Limit reached!](./screenshots.png)

## How the limit works

You start with 5 plugin slots and get one more for every 10 files in your vault:

```ts
limit = 5 + Math.floor(files / 10);
```

Every file counts, attachments too. The plugin checks once a second. When you're at or over the limit, the **Browse** button in **Settings → Community plugins** turns into a disabled **Limit reached!** button, and **Install** in the plugin browser is disabled.

Disabled plugins count. They stay installed in `.obsidian/plugins`, so they still take a slot. The limit counts what you've installed, whether it runs or not.

You can also end up over the limit. That happens when you delete notes, or when you installed plugins before turning Installation Limitter on.

## What was missing

The block worked, but it was the only feedback the plugin gave. You hit **Limit reached!** and had no idea how far away the next slot was. And since disabled plugins take a slot, you could switch a plugin off to make room, see nothing change, and get no hint why.

My pull request adds a dashboard to **Settings → Installation Limitter** with three things:

- Slots used out of slots earned. A pill says "4 free", "Full" or "2 over" in green, yellow or red. The bar under it stays in the theme's accent color while you have free slots and turns yellow or red after that.
- Progress toward the next slot, for example "5 / 10 files", with its own bar.
- Installed plugins, split into "Enabled" and "Disabled, still taking a slot".

The same PR fixes two install steps in the README (the Releases link and the plugin folder name), adds the screenshots, and attaches `styles.css` to releases. Version 1.0.4 shipped without that file, and the dashboard needs it.

## The math in one place

Before the dashboard, the limit was computed inline next to the button-blocking code. I moved it into `quota.ts`, so the blocking check and the dashboard read the same numbers:

```ts title="src/quota.ts"
export function getQuota(app: App): Quota {
  const filesCount = app.vault.getFiles().length;
  // Counts all installed community plugins, including disabled ones
  const pluginsCount = Object.keys(getManifests(app)).length;
  const limit = BASE_LIMIT + Math.floor(filesCount / FILES_PER_SLOT);
  const remaining = limit - pluginsCount;
  const nextSlotProgress = filesCount % FILES_PER_SLOT;
  const limitReached = pluginsCount >= limit;
  // Installing needs limit > pluginsCount, i.e. pluginsCount + 1 - BASE_LIMIT earned slots
  const filesToInstall = limitReached
    ? (pluginsCount + 1 - BASE_LIMIT) * FILES_PER_SLOT - filesCount
    : 0;
  // ...
}
```

`filesToInstall` is the "Write N more files" line. To install one more plugin you need `pluginsCount + 1` slots, which means `pluginsCount + 1 - 5` earned slots, at 10 files each. With 9 plugins and 23 files that's `(9 + 1 - 5) × 10 - 23 = 27`, the number in the red screenshot. With 42 files it's 8, the yellow one.

## Obsidian 1.13 caches settings tabs

Since Obsidian 1.13, a plugin can describe its settings tab with `getSettingDefinitions()`. Obsidian builds those definitions once, when the tab is added, and shows that cached copy every time you open the tab until you call `update()`. That works for a list of toggles. A dashboard has to change whenever you add a file or install a plugin.

Calling `update()` every second would rebuild the tab for nothing. So the tab remembers what it was built from: the file count and the sorted plugin list, with a `+` or `-` for enabled state. The once-a-second check that already existed now also compares that key and calls `update()` only when it changed. An open tab re-renders live.

```ts title="src/settings.ts"
refreshIfChanged(quota: Quota): void {
	// Older versions call display() on every open, so they're always fresh
	if (!requireApiVersion('1.13.0')) {
		return;
	}
	if (dashboardKey(this.app, quota) !== this.builtFrom) {
		this.update();
	}
}
```

Older Obsidian versions use `display()`, and the plugin's `minAppVersion` is still 1.2.3, so both paths stay. They render the same rows from `dashboard.ts`: each row is a name, an optional description, and an optional `render(setting)` function.

## Render runs again on the same row

`update()` keeps the rendered rows and calls `render` on them again. A helper that only appends would leave two pills and two progress bars after the first refresh. So each helper first removes what an earlier render added:

```ts title="src/dashboard.ts"
function removeOwn(parent: HTMLElement, cls: string) {
  parent.querySelector(`:scope > .${cls}`)?.remove();
}

function addPill(setting: Setting, text: string, tone: PillTone) {
  removeOwn(setting.nameEl, 'plugins-limitter-pill');
  setting.nameEl.createSpan({ cls: ['plugins-limitter-pill', `mod-${tone}`], text });
}
```

The plugin chips follow the same rule, and they live in `infoEl` outside `descEl`, so a `setDesc` call can't wipe them.

:::note
The dashboard rows put nothing in `controlEl`, the right-hand column where a setting's toggle or button would go. Obsidian hides an empty control column, so the info column with the bar or the chips spans the whole row.
:::

## Real screenshots

I wanted the README to show real states. I ran a second Obsidian with its own profile and a demo vault and drove it over the Chrome DevTools Protocol. A script created notes to move the dashboard between the red, yellow and green states. The fourth screenshot is the blocked **Browse** button.

I tested the PR on macOS with light and dark themes, in English and Ukrainian. I haven't tested it on mobile. The new strings went into every locale file the plugin ships.

## Install

In Obsidian, open **Settings → Community plugins → Browse** and search for "Installation Limitter". The listing notes that the plugin hasn't been manually reviewed by Obsidian staff. After you enable it, open **Settings → Installation Limitter** to see the dashboard.

:::tip
You can earn slots by creating empty notes, or turn the plugin off. It's a nudge, and you can get around it. What it does is make installing a plugin a decision you think about for a second. I have 4 installed.
:::

- [Installation Limitter on GitHub](https://github.com/mainarthur/obsidian-plugins-limitter), by Arthur Kh
- [My pull request with the dashboard](https://github.com/mainarthur/obsidian-plugins-limitter/pull/2)

Thanks to Arthur for the plugin and for merging the PR.
