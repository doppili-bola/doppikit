import { code, json, TITLE, type Part, type Project } from '../part.js';

/** Hono and Express share everything but the application itself. */
export function server({ framework, has }: Project): Part {
  const hono = framework === 'hono';
  const zod = has('zod');
  const middleware = has('hono-middleware');
  return {
    dependencies: hono ? ['hono', '@hono/node-server'] : ['express'],
    devDependencies: ['typescript', 'tsx', '@types/node', ...(hono ? [] : ['@types/express'])],
    scripts: { dev: 'tsx watch src/index.ts', build: 'tsc -p tsconfig.build.json', start: 'node dist/index.js', typecheck: 'tsc --noEmit' },
    files: {
      'tsconfig.json': json({
        compilerOptions: { target: 'ES2023', module: 'NodeNext', types: ['node'], strict: true, skipLibCheck: true, noEmit: true },
        include: ['src', '*.config.ts'],
      }),
      'tsconfig.build.json': json({
        extends: './tsconfig.json',
        compilerOptions: { noEmit: false, outDir: 'dist', rootDir: 'src' },
        include: ['src'],
        exclude: ['src/**/*.test.ts'],
      }),
      'src/index.ts': hono
        ? code(
            "import { serve } from '@hono/node-server';",
            zod && "import { zValidator } from '@hono/zod-validator';",
            "import { Hono } from 'hono';",
            middleware && "import { cors } from 'hono/cors';",
            middleware && "import { logger } from 'hono/logger';",
            middleware && "import { secureHeaders } from 'hono/secure-headers';",
            zod && "import { User } from './lib/user.js';",
            '',
            'const app = new Hono();',
            middleware && 'app.use(logger(), secureHeaders(), cors());',
            '',
            `app.get('/', (c) => c.json({ message: '${TITLE}' }));`,
            zod && "app.post('/users', zValidator('json', User), (c) => c.json(c.req.valid('json'), 201));",
            '',
            'const port = Number(process.env.PORT ?? 3000);',
            'serve({ fetch: app.fetch, port }, () => {',
            '  console.log(`Listening on http://localhost:${port}`);',
            '});',
          )
        : code(
            has('cors') && "import cors from 'cors';",
            "import express from 'express';",
            has('rate-limit') && "import { rateLimit } from 'express-rate-limit';",
            has('helmet') && "import helmet from 'helmet';",
            has('morgan') && "import morgan from 'morgan';",
            zod && "import { User } from './lib/user.js';",
            '',
            'const app = express();',
            has('morgan') && "app.use(morgan('dev'));",
            has('helmet') && 'app.use(helmet());',
            has('cors') && 'app.use(cors());',
            has('rate-limit') && 'app.use(rateLimit({ windowMs: 60_000, limit: 100 }));',
            'app.use(express.json());',
            '',
            "app.get('/', (_req, res) => {",
            `  res.json({ message: '${TITLE}' });`,
            '});',
            zod && '',
            zod && "app.post('/users', (req, res) => {",
            zod && '  const user = User.safeParse(req.body);',
            zod && '  if (user.success) res.status(201).json(user.data);',
            zod && '  else res.status(400).json({ issues: user.error.issues });',
            zod && '});',
            '',
            'const port = Number(process.env.PORT ?? 3000);',
            'app.listen(port, () => {',
            '  console.log(`Listening on http://localhost:${port}`);',
            '});',
          ),
    },
  };
}
