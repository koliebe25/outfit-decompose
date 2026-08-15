/**
 * OpenAI 의 json_schema 응답 형식은 strict 모드가 기본이고, strict 는 모든 object 에
 *   - additionalProperties: false
 *   - properties 의 모든 키가 required
 * 를 요구한다. 빠지면 요청 자체가 거부된다.
 *
 *   Invalid schema for response_format 'product_spec':
 *   In context=(), 'additionalProperties' is required to be supplied and to be false.
 *
 * Gemini 는 이 키를 요구하지도 않고 OpenAPI 부분집합이라 넣으면 거부될 수 있다.
 * 그래서 스키마 원본은 두 회사 공통으로 두고, OpenAI 로 보낼 때만 여기서 변환한다.
 */
export function toStrictJsonSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(toStrictJsonSchema);
  if (schema === null || typeof schema !== "object") return schema;

  const node: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(schema)) {
    node[key] = toStrictJsonSchema(value);
  }

  if (node.type === "object") {
    node.additionalProperties = false;
    const properties = node.properties;
    if (properties && typeof properties === "object") {
      node.required = Object.keys(properties as Record<string, unknown>);
    }
  }

  return node;
}
