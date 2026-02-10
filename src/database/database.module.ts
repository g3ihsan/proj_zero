import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],

      useFactory: (config: ConfigService) => ({
        type: 'mysql',
        host: config.get('DB_HOST'),
        port: Number(config.get('DB_PORT')),
        username: config.get('DB_USERNAME'),
        password: config.get('DB_PASSWORD'),
        database: config.get('DB_NAME'),
        autoLoadEntities: true,
        synchronize: false,
        migrations: ['dist/migrations/*.js'],
        migrationsRun: false,
        logging: config.get('NODE_ENV') === 'development',
        extra: {
          connectionLimit: 5,

          // Close idle connections instead of keeping them forever
          waitForConnections: true,
          queueLimit: 0,

          // These help prevent hanging connections
          enableKeepAlive: true,
          keepAliveInitialDelay: 0,
        },
      }),
    }),
  ],
})
export class DatabaseModule {}
