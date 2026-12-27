import { randomBytes } from 'node:crypto';
import { code, json, TITLE, type Files, type Part, type Project } from '../part.js';

/** NestJS modules are registered in shared files, so the whole application is composed here. */
export function nest({ name, has }: Project): Part {
  const [validation, swagger, jwt, throttler, schedule, websockets, typeorm] = [
    'class-validator', 'swagger', 'jwt', 'throttler', 'schedule', 'websockets', 'typeorm',
  ].map(has);
  // The JWT secret is read from .env, which needs the config module.
  const config = has('config') || jwt;
  const users = validation || typeorm;

  const list = (key: string, items: Array<string | false | undefined>): string | false => {
    const present = items.filter(Boolean);
    return present.length > 0 && `  ${key}: [${present.length > 1 ? `\n    ${present.join(',\n    ')},\n  ` : present[0]}],`;
  };

  const files: Files = {
    'nest-cli.json': json({
      $schema: 'https://json.schemastore.org/nest-cli',
      collection: '@nestjs/schematics',
      sourceRoot: 'src',
      compilerOptions: { deleteOutDir: true },
    }),
    'tsconfig.json': json({
      compilerOptions: {
        target: 'ES2023',
        module: 'NodeNext',
        types: ['node'],
        strict: true,
        skipLibCheck: true,
        noEmit: true,
        // Dependency injection reads constructor types at runtime.
        experimentalDecorators: true,
        emitDecoratorMetadata: true,
      },
      include: ['src', '*.config.ts'],
    }),
    'tsconfig.build.json': json({
      extends: './tsconfig.json',
      compilerOptions: { noEmit: false, outDir: 'dist', rootDir: 'src' },
      include: ['src'],
      exclude: ['src/**/*.test.ts'],
    }),
    'src/main.ts': code(
      "import 'reflect-metadata';",
      validation && "import { ValidationPipe } from '@nestjs/common';",
      "import { NestFactory } from '@nestjs/core';",
      swagger && "import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';",
      "import { AppModule } from './app.module.js';",
      '',
      'const app = await NestFactory.create(AppModule);',
      validation && 'app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));',
      swagger && '',
      swagger && `const document = new DocumentBuilder().setTitle('${name}')${jwt ? '.addBearerAuth()' : ''}.build();`,
      swagger && "SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, document));",
      '',
      'await app.listen(process.env.PORT ?? 3000);',
      'console.log(`Listening on ${await app.getUrl()}`);',
    ),
    'src/app.module.ts': code(
      "import { Module } from '@nestjs/common';",
      config && `import { ConfigModule${jwt ? ', ConfigService' : ''} } from '@nestjs/config';`,
      throttler && "import { APP_GUARD } from '@nestjs/core';",
      jwt && "import { JwtModule } from '@nestjs/jwt';",
      schedule && "import { ScheduleModule } from '@nestjs/schedule';",
      throttler && "import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';",
      typeorm && "import { TypeOrmModule } from '@nestjs/typeorm';",
      "import { AppController } from './app.controller.js';",
      "import { AppService } from './app.service.js';",
      websockets && "import { EventsGateway } from './events/events.gateway.js';",
      schedule && "import { TasksService } from './tasks/tasks.service.js';",
      users && "import { UsersModule } from './users/users.module.js';",
      '',
      '@Module({',
      list('imports', [
        config && 'ConfigModule.forRoot({ isGlobal: true })',
        jwt &&
          [
            'JwtModule.registerAsync({',
            '  global: true,',
            '  inject: [ConfigService],',
            '  useFactory: (config: ConfigService) => ({',
            "    secret: config.getOrThrow<string>('JWT_SECRET'),",
            "    signOptions: { expiresIn: '1h' },",
            '  }),',
            '})',
          ].join('\n    '),
        throttler && 'ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }])',
        schedule && 'ScheduleModule.forRoot()',
        typeorm &&
          [
            'TypeOrmModule.forRoot({',
            "  type: 'better-sqlite3',",
            "  database: process.env.DATABASE_PATH ?? 'local.sqlite',",
            '  autoLoadEntities: true,',
            '  // Convenient in development. Use migrations in production.',
            "  synchronize: process.env.NODE_ENV !== 'production',",
            '})',
          ].join('\n    '),
        users && 'UsersModule',
      ]),
      '  controllers: [AppController],',
      list('providers', [
        'AppService',
        schedule && 'TasksService',
        websockets && 'EventsGateway',
        throttler && '{ provide: APP_GUARD, useClass: ThrottlerGuard }',
      ]),
      '})',
      'export class AppModule {}',
    ),
    'src/app.controller.ts': code(
      "import { Controller, Get } from '@nestjs/common';",
      "import { AppService } from './app.service.js';",
      '',
      '@Controller()',
      'export class AppController {',
      '  constructor(private readonly appService: AppService) {}',
      '',
      '  @Get()',
      '  getMessage() {',
      '    return this.appService.getMessage();',
      '  }',
      '}',
    ),
    'src/app.service.ts': code(
      "import { Injectable } from '@nestjs/common';",
      '',
      '@Injectable()',
      'export class AppService {',
      '  getMessage() {',
      `    return { message: '${TITLE}' };`,
      '  }',
      '}',
    ),
  };

  if (config) {
    files['.env.example'] = code('PORT=3000', jwt && 'JWT_SECRET=');
    files['.env'] = code('PORT=3000', jwt && `JWT_SECRET=${randomBytes(32).toString('hex')}`);
  }
  if (users) Object.assign(files, usersFeature({ validation, swagger, typeorm }));
  if (jwt) {
    files['src/auth/auth.guard.ts'] = code(
      "import { type CanActivate, type ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';",
      "import { JwtService } from '@nestjs/jwt';",
      "import type { Request } from 'express';",
      '',
      '/** Protects a route: @UseGuards(AuthGuard) */',
      '@Injectable()',
      'export class AuthGuard implements CanActivate {',
      '  constructor(private readonly jwt: JwtService) {}',
      '',
      '  async canActivate(context: ExecutionContext): Promise<boolean> {',
      '    const request = context.switchToHttp().getRequest<Request & { user?: unknown }>();',
      "    const [type, token] = request.headers.authorization?.split(' ') ?? [];",
      "    if (type !== 'Bearer' || !token) throw new UnauthorizedException();",
      '    try {',
      '      request.user = await this.jwt.verifyAsync(token);',
      '    } catch {',
      '      throw new UnauthorizedException();',
      '    }',
      '    return true;',
      '  }',
      '}',
    );
  }
  if (schedule) {
    files['src/tasks/tasks.service.ts'] = code(
      "import { Injectable, Logger } from '@nestjs/common';",
      "import { Cron, CronExpression } from '@nestjs/schedule';",
      '',
      '@Injectable()',
      'export class TasksService {',
      '  private readonly logger = new Logger(TasksService.name);',
      '',
      '  @Cron(CronExpression.EVERY_HOUR)',
      '  handleHourly() {',
      "    this.logger.log('Runs every hour');",
      '  }',
      '}',
    );
  }
  if (websockets) {
    files['src/events/events.gateway.ts'] = code(
      "import { MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';",
      '',
      '@WebSocketGateway()',
      'export class EventsGateway {',
      "  @SubscribeMessage('echo')",
      '  echo(@MessageBody() message: string) {',
      '    return message;',
      '  }',
      '}',
    );
  }

  return {
    dependencies: ['@nestjs/common', '@nestjs/core', '@nestjs/platform-express', 'reflect-metadata', 'rxjs'],
    devDependencies: ['typescript', '@nestjs/cli', '@nestjs/schematics', '@types/express', '@types/node'],
    scripts: { dev: 'nest start --watch', build: 'nest build', start: 'node dist/main.js', typecheck: 'tsc --noEmit' },
    files,
  };
}

function usersFeature({ validation, swagger, typeorm }: Record<'validation' | 'swagger' | 'typeorm', boolean | undefined>): Files {
  const files: Files = {
    'src/users/create-user.dto.ts': code(
      swagger && "import { ApiProperty } from '@nestjs/swagger';",
      validation && "import { IsEmail, IsNotEmpty, IsString } from 'class-validator';",
      (swagger || validation) && '',
      'export class CreateUserDto {',
      swagger && '  @ApiProperty()',
      validation && '  @IsString()',
      validation && '  @IsNotEmpty()',
      '  name!: string;',
      '',
      swagger && '  @ApiProperty()',
      validation && '  @IsEmail()',
      '  email!: string;',
      '}',
    ),
    'src/users/users.service.ts': typeorm
      ? code(
          "import { Injectable } from '@nestjs/common';",
          "import { InjectRepository } from '@nestjs/typeorm';",
          "import { Repository } from 'typeorm';",
          "import { CreateUserDto } from './create-user.dto.js';",
          "import { User } from './user.entity.js';",
          '',
          '@Injectable()',
          'export class UsersService {',
          '  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}',
          '',
          '  findAll() {',
          '    return this.users.find();',
          '  }',
          '',
          '  create(user: CreateUserDto) {',
          '    return this.users.save(this.users.create(user));',
          '  }',
          '}',
        )
      : code(
          "import { Injectable } from '@nestjs/common';",
          "import { CreateUserDto } from './create-user.dto.js';",
          '',
          '@Injectable()',
          'export class UsersService {',
          '  private readonly users: CreateUserDto[] = [];',
          '',
          '  findAll() {',
          '    return this.users;',
          '  }',
          '',
          '  create(user: CreateUserDto) {',
          '    this.users.push(user);',
          '    return user;',
          '  }',
          '}',
        ),
    'src/users/users.controller.ts': code(
      "import { Body, Controller, Get, Post } from '@nestjs/common';",
      "import { CreateUserDto } from './create-user.dto.js';",
      "import { UsersService } from './users.service.js';",
      '',
      "@Controller('users')",
      'export class UsersController {',
      '  constructor(private readonly users: UsersService) {}',
      '',
      '  @Get()',
      '  findAll() {',
      '    return this.users.findAll();',
      '  }',
      '',
      '  @Post()',
      '  create(@Body() user: CreateUserDto) {',
      '    return this.users.create(user);',
      '  }',
      '}',
    ),
    'src/users/users.module.ts': code(
      "import { Module } from '@nestjs/common';",
      typeorm ? "import { TypeOrmModule } from '@nestjs/typeorm';" : false,
      typeorm ? "import { User } from './user.entity.js';" : false,
      "import { UsersController } from './users.controller.js';",
      "import { UsersService } from './users.service.js';",
      '',
      '@Module({',
      typeorm ? '  imports: [TypeOrmModule.forFeature([User])],' : false,
      '  controllers: [UsersController],',
      '  providers: [UsersService],',
      '})',
      'export class UsersModule {}',
    ),
  };
  if (typeorm) {
    files['src/users/user.entity.ts'] = code(
      "import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';",
      '',
      '@Entity()',
      'export class User {',
      '  @PrimaryGeneratedColumn()',
      '  id!: number;',
      '',
      '  @Column()',
      '  name!: string;',
      '',
      '  @Column()',
      '  email!: string;',
      '}',
    );
  }
  return files;
}
