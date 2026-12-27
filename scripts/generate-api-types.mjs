import fs from 'node:fs';
import path from 'node:path';

const specPath = path.resolve(process.cwd(), 'openapi.json');
const outPath = path.resolve(process.cwd(), 'src/types/api.generated.ts');

const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));

function refName(ref) {
  return ref.split('/').pop();
}

function schemaToTs(schema, indent = '      ') {
  if (!schema || typeof schema !== 'object') return 'unknown';
  if (schema.$ref) {
    return `components['schemas']['${refName(schema.$ref)}']`;
  }
  if (schema.const !== undefined) {
    return JSON.stringify(schema.const);
  }
  if (Array.isArray(schema.enum)) {
    return schema.enum.map((v) => JSON.stringify(v)).join(' | ');
  }
  if (Array.isArray(schema.anyOf)) {
    return schema.anyOf.map((s) => schemaToTs(s, indent)).join(' | ');
  }
  if (Array.isArray(schema.oneOf)) {
    return schema.oneOf.map((s) => schemaToTs(s, indent)).join(' | ');
  }
  if (schema.type === 'null') return 'null';
  if (schema.type === 'string') return 'string';
  if (schema.type === 'integer' || schema.type === 'number') return 'number';
  if (schema.type === 'boolean') return 'boolean';
  if (schema.type === 'array') {
    const inner = schemaToTs(schema.items, indent);
    return inner.includes(' | ') ? `(${inner})[]` : `${inner}[]`;
  }
  if (schema.type === 'object' || schema.properties) {
    const props = schema.properties ?? {};
    const keys = Object.keys(props);
    if (keys.length === 0) return 'Record<string, unknown>';
    const required = new Set(schema.required ?? []);
    const lines = keys.map((k) => {
      const opt = required.has(k) ? '' : '?';
      const tsType = schemaToTs(props[k], indent + '  ');
      const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? k : JSON.stringify(k);
      return `${indent}  ${safeKey}${opt}: ${tsType};`;
    });
    return `{\n${lines.join('\n')}\n${indent}}`;
  }
  return 'unknown';
}

const schemaEntries = Object.entries(spec.components?.schemas ?? {}).map(([name, schema]) => {
  return `    ${name}: ${schemaToTs(schema, '    ')};`;
});

const pathEntries = Object.entries(spec.paths ?? {}).map(([route, methods]) => {
  const methodEntries = Object.entries(methods).map(([method, op]) => {
    const params = op.parameters ?? [];
    const headerParams = params.filter((p) => p.in === 'header');
    const pathParams = params.filter((p) => p.in === 'path');
    const queryParams = params.filter((p) => p.in === 'query');

    const paramBlocks = [];
    if (headerParams.length) {
      paramBlocks.push(
        `        header: {\n${headerParams
          .map(
            (p) =>
              `          ${JSON.stringify(p.name)}${p.required ? '' : '?'}: ${schemaToTs(
                p.schema,
                '          ',
              )};`,
          )
          .join('\n')}\n        };`,
      );
    }
    if (pathParams.length) {
      paramBlocks.push(
        `        path: {\n${pathParams
          .map(
            (p) =>
              `          ${JSON.stringify(p.name)}${p.required ? '' : '?'}: ${schemaToTs(
                p.schema,
                '          ',
              )};`,
          )
          .join('\n')}\n        };`,
      );
    }
    if (queryParams.length) {
      paramBlocks.push(
        `        query: {\n${queryParams
          .map(
            (p) =>
              `          ${JSON.stringify(p.name)}${p.required ? '' : '?'}: ${schemaToTs(
                p.schema,
                '          ',
              )};`,
          )
          .join('\n')}\n        };`,
      );
    }

    const reqSchema = op.requestBody?.content?.['application/json']?.schema;
    const reqBlock = reqSchema
      ? `      requestBody: {\n        content: {\n          'application/json': ${schemaToTs(
          reqSchema,
          '          ',
        )};\n        };\n      };`
      : '';

    const respLines = Object.entries(op.responses ?? {}).map(([code, res]) => {
      const jsonSchema = res.content?.['application/json']?.schema;
      if (!jsonSchema) {
        return `        ${code}: { content?: never };`;
      }
      return `        ${code}: { content: { 'application/json': ${schemaToTs(
        jsonSchema,
        '        ',
      )} } };`;
    });

    const parts = [];
    if (paramBlocks.length) {
      parts.push(`      parameters: {\n${paramBlocks.join('\n')}\n      };`);
    }
    if (reqBlock) parts.push(reqBlock);
    parts.push(`      responses: {\n${respLines.join('\n')}\n      };`);

    return `    ${method}: {\n${parts.join('\n')}\n    };`;
  });

  return `  ${JSON.stringify(route)}: {\n${methodEntries.join('\n')}\n  };`;
});

const output = `/**
 * This file was auto-generated directly from openapi.json.
 * Do not edit manually. Regenerate with: npm run gen:api
 */

export interface paths {
${pathEntries.join('\n')}
}

export interface components {
  schemas: {
${schemaEntries.join('\n')}
  };
}
`;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, output, 'utf8');
console.log(`Generated ${outPath} from ${specPath}`);
