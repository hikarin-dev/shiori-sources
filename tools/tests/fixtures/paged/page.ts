// A made-up page script for the tester's own tests. Each function asks the site's own client, in the site's page:
// `read` serves the source's lists, `gate` earns the token its item requests carry.
type Client = { list(kind: unknown): Promise<unknown>; token(): Promise<string> };
const client = () => (window as unknown as { siteClient: Client }).siteClient;

export async function read(route: string, value: unknown) {
  if (route === 'list') return client().list(value);
  throw new Error(`no route ${route}`);
}

export async function gate(route: string) {
  if (route === 'token') return client().token();
  throw new Error(`no route ${route}`);
}
