import { AppModule } from '@/app.module';
import { configureApp } from '@/app.setup';
import { PrismaService } from '@/core/prisma/prisma.service';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';

export type SignedInUser = {
  id: string;
  agent: ReturnType<typeof request.agent>;
};

export type IntApp = {
  prisma: PrismaService;
  /** A visitor without a session. */
  visitor: () => ReturnType<typeof request.agent>;
  /** Signs a new user up through the real auth endpoint; the agent keeps the session cookie. */
  signUp: (name: string) => Promise<SignedInUser>;
  clean: () => Promise<void>;
  close: () => Promise<void>;
};

export async function startIntApp(): Promise<IntApp> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  // One listening server for the file: concurrent requests then really race.
  await app.listen(0);
  const server = app.getHttpServer();
  const prisma = app.get(PrismaService);

  return {
    prisma,
    visitor: () => request.agent(server),
    signUp: async (name): Promise<SignedInUser> => {
      const agent = request.agent(server);
      const response = await agent.post('/api/auth/sign-up/email').send({
        name,
        email: `${name.toLowerCase()}@example.com`,
        password: 'password1',
      });
      if (response.status !== 200) {
        throw new Error(`Sign-up failed: ${response.status} ${response.text}`);
      }
      return { id: response.body.user.id as string, agent };
    },
    clean: async (): Promise<void> => {
      await prisma.$executeRawUnsafe(
        'TRUNCATE TABLE "quack", "session", "account", "verification", "user" CASCADE',
      );
    },
    close: () => app.close(),
  };
}
