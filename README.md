# Jira Lens

A [Herdr](https://herdr.dev) popup for reading and updating Jira tickets without leaving the terminal. Press
Cmd+J and it lists the tickets for the terminal you're in: the key in its git branch, keys on its
screen and tickets you read there before. Pick one to see its status, fields, description, an
epic's issues, links and comments. Click the status, the assignee or Comment to change the ticket.

![Jira Lens](preview.png)

## Install

Ask your Herdr agent to install `github.com/reubenjds/herdr-jira-lens`, or copy `mods/jira-lens`
into `~/.config/herdr-app/mods/` and merge `keys.json` into yours.

## Set up

Create `~/.config/jira-lens/config.json`:

```json
{ "site": "https://your-team.atlassian.net", "email": "<your Jira email>" }
```

Then give it an [Atlassian API token](https://id.atlassian.com/manage-profile/security/api-tokens),
either in the Keychain or as an environment variable Herdr can see:

```sh
security add-generic-password -s jira-lens -a "<your Jira email>" -w <token>
# or
launchctl setenv JIRA_LENS_TOKEN <token>
```

To pick who the assignee list offers first, add `favorites` to the config, with each person's
Atlassian account ID (the last part of their Jira profile URL). Typing a name still searches everyone:

```json
"favorites": [{ "id": "<account id>", "name": "Ann Example", "email": "ann@example.com" }]
```

Until it can reach Jira, the popup shows a card with these steps. [RECIPE.md](RECIPE.md) has the
full design and behaviour. Jira Cloud only.

## Tickets above each chat

Set the pane header's mod to `jira-lens` in your layout to show a chat's tickets above it:

```json
"pane": { "header": { "content": { "mod": "jira-lens" }, "height": 32 } }
```

Press ⌘S on a ticket in the popup to pin it to the chat, and again to unpin it. The key in the pane's
git branch shows by itself. Pins are the terminal's `jira` label, so an agent can set them too: `hc label $HC_TERMINAL_ID jira=PROJ-1,PROJ-2` (`jira=` clears it).

## License

MIT. Icons are from [Lucide](https://lucide.dev) (ISC), see
[THIRD_PARTY.md](mods/jira-lens/THIRD_PARTY.md).
