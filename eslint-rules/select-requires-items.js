const SELECT_MODULE = "@/components/ui/select"

const selectRequiresItems = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Un Select de Base UI con valor asignado muestra el value crudo hasta que se abre el popup si no recibe items en la raíz.",
    },
    schema: [],
    messages: {
      missingItems:
        "Este <Select> recibe value/defaultValue pero no items: antes de abrirse muestra el valor crudo (un UUID, un código). Pasá items={[{ value, label }]} en la raíz. Ver AGENTS.md.",
    },
  },
  create(context) {
    const localNames = new Set()
    return {
      ImportDeclaration(node) {
        if (node.source.value !== SELECT_MODULE) return
        for (const specifier of node.specifiers) {
          if (specifier.type === "ImportSpecifier" && specifier.imported.name === "Select") {
            localNames.add(specifier.local.name)
          }
        }
      },
      JSXOpeningElement(node) {
        if (node.name.type !== "JSXIdentifier" || !localNames.has(node.name.name)) return
        const names = new Set(
          node.attributes
            .filter((attribute) => attribute.type === "JSXAttribute")
            .map((attribute) => attribute.name.name),
        )
        const hasSpread = node.attributes.some((attribute) => attribute.type === "JSXSpreadAttribute")
        if (hasSpread || names.has("items")) return
        if (names.has("value") || names.has("defaultValue")) {
          context.report({ node, messageId: "missingItems" })
        }
      },
    }
  },
}

export default selectRequiresItems
