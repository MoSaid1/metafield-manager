import { Form, useLoaderData, useNavigation } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const url = new URL(request.url);
  const q = url.searchParams.get("q") || "";

  const response = await admin.graphql(
    `#graphql
    query searchProducts($query: String!) {
      products(first: 20, query: $query) {
        edges {
          node {
            id
            title
            status
            featuredImage {
              url
              altText
            }
            ingredients: metafield(namespace: "$app", key: "ingredients") {
              value
            }
          }
        }
      }
    }`,
    { variables: { query: q ? `title:*${q}*` : "" } },
  );

  const data = await response.json();
  const products = data.data.products.edges.map((e) => e.node);
  return { products, q };
};

export default function Index() {
  const { products, q } = useLoaderData();
  const navigation = useNavigation();
  const isSearching = navigation.state === "loading";

  return (
    <s-page heading="Ingredient Manager">
      <s-section heading="Find a product">
        <Form method="get">
          <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
            <input
              name="q"
              defaultValue={q}
              placeholder="Search by product name…"
              style={{
                flex: 1,
                padding: "8px 12px",
                border: "1px solid #8c9196",
                borderRadius: 6,
                fontSize: 14,
              }}
            />
            <s-button submit disabled={isSearching}>
              {isSearching ? "Searching…" : "Search"}
            </s-button>
          </div>
        </Form>
      </s-section>

      {products.length > 0 && (
        <s-section heading={`${products.length} product${products.length > 1 ? "s" : ""} found`}>
          <s-stack direction="block" gap="tight">
            {products.map((product) => {
              const numericId = product.id.split("/").pop();
              let ingredientCount = 0;
              if (product.ingredients?.value) {
                try {
                  ingredientCount = JSON.parse(product.ingredients.value).length;
                } catch (_e) { /* ignore parse errors */ }
              }
              return (
                <s-box
                  key={product.id}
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
                    {product.featuredImage ? (
                      <img
                        src={product.featuredImage.url}
                        alt={product.featuredImage.altText || product.title}
                        style={{
                          width: 48,
                          height: 48,
                          objectFit: "cover",
                          borderRadius: 6,
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 48,
                          height: 48,
                          background: "#f6f6f7",
                          borderRadius: 6,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 20,
                          flexShrink: 0,
                        }}
                      >
                        📦
                      </div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: 14,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {product.title}
                      </div>
                      <div style={{ fontSize: 12, color: "#6d7175", marginTop: 2 }}>
                        {ingredientCount > 0
                          ? `${ingredientCount} ingredient${ingredientCount > 1 ? "s" : ""}`
                          : "No ingredients yet"}
                        {" · "}
                        <span
                          style={{
                            color:
                              product.status === "ACTIVE" ? "#008060" : "#6d7175",
                          }}
                        >
                          {product.status.toLowerCase()}
                        </span>
                      </div>
                    </div>
                    <s-link href={`/app/products/${numericId}`}>
                      Edit →
                    </s-link>
                  </div>
                </s-box>
              );
            })}
          </s-stack>
        </s-section>
      )}

      {products.length === 0 && q && !isSearching && (
        <s-section>
          <s-paragraph>No products found for &quot;{q}&quot;.</s-paragraph>
        </s-section>
      )}

      {products.length === 0 && !q && (
        <s-section slot="aside" heading="How it works">
          <s-paragraph>
            Search for a product above, then click &quot;Edit →&quot; to manage its
            ingredients. Ingredients are saved as a metafield on the product
            and can be displayed in your storefront.
          </s-paragraph>
        </s-section>
      )}
    </s-page>
  );
}

export const headers = (headersArgs) => boundary.headers(headersArgs);
