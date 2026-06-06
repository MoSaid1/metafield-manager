import { useState, useEffect } from "react";
import { useLoaderData, useFetcher } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";

const COMMON_ICONS = [
  "🌿", "💧", "🌸", "🍋", "🌹", "🌺", "🍃", "🌾", "🧴", "🫧",
  "🍯", "🥥", "🌻", "🌱", "🍀", "🌊", "✨", "🧪", "💎", "🌙",
];

export const loader = async ({ request, params }) => {
  const { admin } = await authenticate.admin(request);
  const productGid = `gid://shopify/Product/${params.productId}`;

  const response = await admin.graphql(
    `#graphql
    query getProduct($id: ID!) {
      product(id: $id) {
        id
        title
        handle
        featuredImage {
          url
          altText
        }
        metafield(namespace: "$app", key: "ingredients") {
          id
          value
        }
      }
    }`,
    { variables: { id: productGid } },
  );

  const data = await response.json();
  const product = data.data.product;

  if (!product) {
    throw new Response("Product not found", { status: 404 });
  }

  let ingredients = [];
  if (product.metafield?.value) {
    try {
      ingredients = JSON.parse(product.metafield.value);
    } catch (_e) { /* ignore parse errors */ }
  }

  return { product, ingredients };
};

export const action = async ({ request, params }) => {
  const { admin } = await authenticate.admin(request);
  const productGid = `gid://shopify/Product/${params.productId}`;
  const formData = await request.formData();
  const ingredients = JSON.parse(formData.get("ingredients") || "[]");

  const response = await admin.graphql(
    `#graphql
    mutation saveIngredients($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) {
        metafields { id key value }
        userErrors { field message }
      }
    }`,
    {
      variables: {
        metafields: [
          {
            ownerId: productGid,
            namespace: "$app",
            key: "ingredients",
            value: JSON.stringify(ingredients),
            type: "json",
          },
        ],
      },
    },
  );

  const data = await response.json();
  const errors = data.data.metafieldsSet.userErrors;
  return { success: errors.length === 0, errors };
};

export default function ProductIngredients() {
  const { product, ingredients: initial } = useLoaderData();
  const fetcher = useFetcher();
  const shopify = useAppBridge();

  const [ingredients, setIngredients] = useState(initial);
  const [showForm, setShowForm] = useState(false);
  const [editIndex, setEditIndex] = useState(null);
  const [icon, setIcon] = useState("🌿");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [nameError, setNameError] = useState("");

  const isSaving = fetcher.state !== "idle";

  useEffect(() => {
    if (fetcher.data?.success) {
      shopify.toast.show("Ingredients saved successfully!");
    } else if (fetcher.data?.errors?.length > 0) {
      shopify.toast.show("Error saving ingredients", { isError: true });
    }
  }, [fetcher.data, shopify]);

  const openAddForm = () => {
    setEditIndex(null);
    setIcon("🌿");
    setName("");
    setDescription("");
    setNameError("");
    setShowForm(true);
  };

  const openEditForm = (index) => {
    const ing = ingredients[index];
    setEditIndex(index);
    setIcon(ing.icon || "🌿");
    setName(ing.name || "");
    setDescription(ing.description || "");
    setNameError("");
    setShowForm(true);
  };

  const handleSubmitIngredient = () => {
    if (!name.trim()) {
      setNameError("Name is required");
      return;
    }
    const entry = { icon, name: name.trim(), description: description.trim() };
    if (editIndex !== null) {
      setIngredients((prev) => prev.map((item, i) => (i === editIndex ? entry : item)));
    } else {
      setIngredients((prev) => [...prev, entry]);
    }
    setShowForm(false);
  };

  const handleRemove = (index) => {
    setIngredients((prev) => prev.filter((_, i) => i !== index));
  };

  const handleMoveUp = (index) => {
    if (index === 0) return;
    setIngredients((prev) => {
      const next = [...prev];
      [next[index - 1], next[index]] = [next[index], next[index - 1]];
      return next;
    });
  };

  const handleMoveDown = (index) => {
    if (index === ingredients.length - 1) return;
    setIngredients((prev) => {
      const next = [...prev];
      [next[index], next[index + 1]] = [next[index + 1], next[index]];
      return next;
    });
  };

  const handleSave = () => {
    const fd = new FormData();
    fd.append("ingredients", JSON.stringify(ingredients));
    fetcher.submit(fd, { method: "POST" });
  };

  return (
    <s-page heading={product.title} back-action-url="/app">
      <s-button
        slot="primary-action"
        onClick={handleSave}
        disabled={isSaving}
      >
        {isSaving ? "Saving…" : "Save"}
      </s-button>

      {/* Ingredient list */}
      <s-section
        heading={`Ingredients${ingredients.length > 0 ? ` (${ingredients.length})` : ""}`}
      >
        {ingredients.length === 0 ? (
          <s-paragraph>
            No ingredients yet. Click &quot;Add Ingredient&quot; to get started.
          </s-paragraph>
        ) : (
          <s-stack direction="block" gap="tight">
            {ingredients.map((ing, index) => (
              <s-box
                key={index}
                padding="base"
                borderWidth="base"
                borderRadius="base"
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <span style={{ fontSize: 28, flexShrink: 0 }}>{ing.icon}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{ing.name}</div>
                    {ing.description && (
                      <div
                        style={{
                          fontSize: 13,
                          color: "#6d7175",
                          marginTop: 2,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {ing.description}
                      </div>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                    <button
                      onClick={() => handleMoveUp(index)}
                      disabled={index === 0}
                      title="Move up"
                      style={iconBtnStyle(index === 0)}
                    >
                      ↑
                    </button>
                    <button
                      onClick={() => handleMoveDown(index)}
                      disabled={index === ingredients.length - 1}
                      title="Move down"
                      style={iconBtnStyle(index === ingredients.length - 1)}
                    >
                      ↓
                    </button>
                    <button
                      onClick={() => openEditForm(index)}
                      title="Edit"
                      style={iconBtnStyle(false)}
                    >
                      ✏️
                    </button>
                    <button
                      onClick={() => handleRemove(index)}
                      title="Remove"
                      style={iconBtnStyle(false)}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              </s-box>
            ))}
          </s-stack>
        )}

        {!showForm && (
          <div style={{ marginTop: 12 }}>
            <s-button onClick={openAddForm}>+ Add Ingredient</s-button>
          </div>
        )}
      </s-section>

      {/* Add / Edit form */}
      {showForm && (
        <s-section heading={editIndex !== null ? "Edit Ingredient" : "New Ingredient"}>
          <s-stack direction="block" gap="base">
            {/* Icon picker */}
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                Icon
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                {COMMON_ICONS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => setIcon(emoji)}
                    style={{
                      width: 40,
                      height: 40,
                      fontSize: 20,
                      border: icon === emoji ? "2px solid #008060" : "1px solid #c9cccf",
                      borderRadius: 6,
                      background: icon === emoji ? "#f0fdf4" : "#fff",
                      cursor: "pointer",
                    }}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 13, color: "#6d7175" }}>Or type your own:</span>
                <input
                  type="text"
                  value={icon}
                  onChange={(e) => setIcon(e.target.value)}
                  maxLength={4}
                  style={{
                    width: 60,
                    padding: "6px 8px",
                    border: "1px solid #8c9196",
                    borderRadius: 6,
                    fontSize: 18,
                    textAlign: "center",
                  }}
                />
              </div>
            </div>

            {/* Name */}
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                Name <span style={{ color: "#d82c0d" }}>*</span>
              </div>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (e.target.value.trim()) setNameError("");
                }}
                placeholder="e.g. Aloe Vera"
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  border: `1px solid ${nameError ? "#d82c0d" : "#8c9196"}`,
                  borderRadius: 6,
                  fontSize: 14,
                  boxSizing: "border-box",
                }}
              />
              {nameError && (
                <div style={{ color: "#d82c0d", fontSize: 12, marginTop: 4 }}>
                  {nameError}
                </div>
              )}
            </div>

            {/* Description */}
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                Description
              </div>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Soothing plant extract from organic farms"
                rows={3}
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  border: "1px solid #8c9196",
                  borderRadius: 6,
                  fontSize: 14,
                  boxSizing: "border-box",
                  resize: "vertical",
                  fontFamily: "inherit",
                }}
              />
            </div>

            {/* Preview */}
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                Preview
              </div>
              <s-box padding="base" borderWidth="base" borderRadius="base">
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ fontSize: 28 }}>{icon}</span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>
                      {name || "Ingredient name"}
                    </div>
                    {description && (
                      <div style={{ fontSize: 13, color: "#6d7175", marginTop: 2 }}>
                        {description}
                      </div>
                    )}
                  </div>
                </div>
              </s-box>
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <s-button onClick={handleSubmitIngredient}>
                {editIndex !== null ? "Save Changes" : "Add Ingredient"}
              </s-button>
              <s-button onClick={() => setShowForm(false)} variant="tertiary">
                Cancel
              </s-button>
            </div>
          </s-stack>
        </s-section>
      )}

      {/* Metafield info */}
      <s-section slot="aside" heading="Metafield info">
        <s-paragraph>
          Ingredients are stored as a JSON metafield on this product.
        </s-paragraph>
        <s-paragraph>
          <s-text>Namespace: </s-text>
          <code>$app</code>
        </s-paragraph>
        <s-paragraph>
          <s-text>Key: </s-text>
          <code>ingredients</code>
        </s-paragraph>
        <s-paragraph>
          <s-text>Type: </s-text>
          <code>json</code>
        </s-paragraph>
        <s-paragraph>
          Remember to click <strong>Save</strong> after making changes.
        </s-paragraph>
      </s-section>
    </s-page>
  );
}

function iconBtnStyle(disabled) {
  return {
    width: 30,
    height: 30,
    border: "1px solid #c9cccf",
    borderRadius: 4,
    background: disabled ? "#f6f6f7" : "#fff",
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.5 : 1,
    fontSize: 14,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  };
}

export const headers = (headersArgs) => boundary.headers(headersArgs);
