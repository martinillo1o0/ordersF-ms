import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { Logger, ValidationPipe } from '@nestjs/common';
import { MicroserviceOptions, Transport, RpcException } from '@nestjs/microservices';
import { envs } from './config/envs.js';

async function bootstrap() {
  const logger = new Logger('Order MS Main');
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule,

    {
      transport: Transport.NATS,
      options: { servers: envs.natsServers }
    });


  app.enableShutdownHooks();
  app.useGlobalPipes(
    new ValidationPipe({
      exceptionFactory: errors => new RpcException({status:400,message:errors.flatMap(e=>Object.values(e.constraints??{})).join("; ")}),
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,

    },)
  )
  await app.listen();
  logger.log(`Orders microservice connected to NATS`);
}
await bootstrap();
