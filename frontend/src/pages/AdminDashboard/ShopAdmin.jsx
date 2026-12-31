import { installCatalog } from "../../lib/shop";
import { useEffect, useState, useRef } from "react";
import { community, errorMessage } from "../../lib/auth";
import { models } from "../../data/pens";
import "./ShopAdmin.css";

export function TopUp({ user, token }) {
  const [balance, setBalance] = useState(user.balance);
  const [open, show] = useState(false);
  const [busy, wait] = useState(false);
  const [message, report] = useState("");
  const receipt = useRef(null);
  async function submit(e) {
    e.preventDefault();
    const amount = Number(e.currentTarget.elements.amount.value);
    if (
      busy ||
      !window.confirm("Add " + amount + " cheese to " + user.email + "?")
    )
      return;
    if (receipt.current?.amount !== amount)
      receipt.current = { amount, receipt: crypto.randomUUID() };
    wait(true);
    try {
      const wallet = await community(
        "/credits/" + user.id,
        "POST",
        receipt.current,
        token,
      );
      setBalance(wallet.cash);
      receipt.current = null;
      show(false);
      report("Credited +" + amount);
    } catch (e) {
      report(
        errorMessage(e, "Unable to confirm credit. Retry the same amount."),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="stockEditor">
      <strong>{balance} cheese</strong>{" "}
      {!open ? (
        <button
          onClick={() => {
            show(true);
            report("");
          }}
        >
          Top up
        </button>
      ) : (
        <form onSubmit={submit}>
          <input
            aria-label="Cheese amount"
            type="number"
            name="amount"
            required
            min="1"
            max="1000000"
          />
          <button disabled={busy}>Credit</button>
          <button disabled={busy} type="button" onClick={() => show(false)}>
            Cancel
          </button>
        </form>
      )}
      {message && <small role="status">{message}</small>}
    </div>
  );
}

export default function ShopAdmin({ token }) {
  const [items, set] = useState([]);
  const [kind, choose] = useState("pen");
  const [message, report] = useState("");
  const [busy, wait] = useState(false);
  const [query, search] = useState("");
  useEffect(() => {
    let active = true;
    community("/catalog")
      .then((rows) => {
        if (active) set(rows);
      })
      .catch(() => {
        if (active) report("Could not load shop.");
      });
    return () => {
      active = false;
    };
  }, []);
  async function submit(e, item) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const price = Number(values.price);
    const payload = item
      ? { sku: item.sku, price }
      : {
          ...values,
          kind,
          price,
          template: kind === "pen" ? Number(values.template) : null,
        };
    wait(true);
    try {
      const updated = await community("/catalog", "POST", payload, token);
      installCatalog(updated);
      set(updated);
      report((item?.name || values.name) + " saved · " + price + " cheese");
      if (!item) {
        form.reset();
        search(values.name);
      }
    } catch (e) {
      report(errorMessage(e, "Could not update the shop."));
    } finally {
      wait(false);
    }
  }
  return (
    <section className="stockEditor stockPanel">
      <h2>School shop</h2>
      <p>
        New pens use the selected model’s shape, weight and grip. Skins change
        colour only.
      </p>
      <form onSubmit={(e) => submit(e)}>
        <label>
          New item
          <select value={kind} onChange={(e) => choose(e.target.value)}>
            <option value="pen">Pen</option>
            <option value="skin">Skin</option>
          </select>
        </label>
        {kind === "pen" && (
          <label>
            Base pen
            <select name="template">
              {items
                .filter(
                  (i) => i.kind === "pen" && Number(i.itemKey) === i.template,
                )
                .map((i) => (
                  <option key={i.sku} value={i.template}>
                    {i.name} · {models[i.template]?.mass}g
                  </option>
                ))}
            </select>
          </label>
        )}
        <label>
          Name
          <input
            name="name"
            maxLength={40}
            required
            placeholder="e.g. Lagos Lime"
          />
        </label>
        <label>
          Colour
          <input name="color" type="color" defaultValue="#58ad78" />
        </label>
        <label>
          Cheese
          <input
            type="number"
            name="price"
            min="1"
            max="1000000"
            required
            defaultValue={150}
          />
        </label>
        <button disabled={busy || !items.length}>Add {kind}</button>
      </form>
      <p role="status">{message}</p>
      <h2>Prices</h2>
      <input
        type="search"
        placeholder="Find a pen, skin or mod"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      {items
        .filter((i) =>
          (i.kind + " " + i.name)
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
        )
        .map((i) => (
          <form
            key={i.sku + i.price}
            className="stockRow"
            onSubmit={(e) => submit(e, i)}
          >
            <i style={{ background: i.color }} />
            <span>
              {i.name}
              <small>{i.kind === "mod" ? "Per pen · permanent" : i.kind}</small>
            </span>
            <input
              aria-label={i.name + " price"}
              type="number"
              required
              name="price"
              defaultValue={i.price}
              min="1"
              max="1000000"
            />
            <button disabled={busy}>Save price</button>
          </form>
        ))}
    </section>
  );
}
