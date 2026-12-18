# Console plugin integration

The drawer integrations use the OpenShift dynamic plugin registry and the Console action service.
A plugin can contribute to either host by declaring an extension in its own manifest. The host
loads contributions from enabled plugins without a runtime import of the contributing plugin.

| Host       | Slot                                                                       | Extension type or action context                                                       |
| ---------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Networking | Cards under **Observability**                                              | `networking.topology/card`                                                             |
| Networking | Independent topology drawer tabs                                           | `networking.topology/tab`                                                              |
| Networking | Links alongside the Observability cards                                    | `console.action/provider` with `contextId: "networking-console-plugin.topology-links"` |
| NetObserv  | Independent tabs in the traffic flow, traffic topology, and health drawers | `netobserv.drawer/tab`                                                                 |
| NetObserv  | Panels stacked inside **Configuration**                                    | `networking.topology/configuration-panel`                                              |
| NetObserv  | Links in **Configuration** and the health rule action menu                 | `console.action/provider` with `contextId: "netobserv-plugin.networking-links"`        |

An independent tab uses the same declaration shape in either host. Set a plugin-qualified ID
to avoid collisions. Omit `kinds` to allow all scope kinds. Set `requiresNamespace` to limit
the tab to scopes that have a namespace.

```json
{
  "type": "networking.topology/tab",
  "properties": {
    "id": "example-plugin.audit",
    "title": "Audit",
    "kinds": ["Namespace", "Pod"],
    "requiresNamespace": true,
    "component": { "$codeRef": "auditTab" }
  }
}
```

Cards use the same properties without `title`. The host also accepts the legacy `netobserv.topology/observability-card` type. A card can opt into the Networking Route and Ingress **Details** surfaces with `showOnResourceDetails: true`. Configuration panels declare
`kinds` and may set `supportsNamespace: true` to support namespace fallback. On a NetObserv flow
record the host resolves contributions for each endpoint and displays both endpoints under the
same tab ID.

The component receives a scope with an optional `namespace` and optional
`resource: { kind, name, namespace? }`. If present, `agentIPs`, `backendServices`,
and `networkNames` provide extra context supplied by the host. Contributions should handle absent fields and use the Console SDK for resource requests.

Action providers receive the same scope. Return SDK actions with unique IDs and a URL CTA of
the form `{ href: "/..." }`. The slots display enabled URL actions. Use extension flags for
optional capabilities and let Console RBAC govern access to linked resources.
