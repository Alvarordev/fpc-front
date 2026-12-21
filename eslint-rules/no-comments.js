const ALLOWED = [
  /^\s*eslint-(disable|enable)(-next-line|-line)?(\s|$)/,
  /^\s*@ts-expect-error\s+\S/,
  /^\s*@vitest-environment\s/,
  /^\/\s*<reference\s/,
]

const noComments = {
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Prohíbe comentarios en el código. El porqué va en docs/, en el nombre o en un test.",
    },
    schema: [],
    messages: {
      forbidden:
        "Comentario prohibido. Renombrá, extraé una función o documentá la regla en docs/. Ver AGENTS.md.",
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.type === "Shebang") continue
          if (ALLOWED.some((pattern) => pattern.test(comment.value))) continue
          context.report({ loc: comment.loc, messageId: "forbidden" })
        }
      },
    }
  },
}

export default {
  rules: { "no-comments": noComments },
}
