import swaggerJSDoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { Express } from 'express';
import env from './environment';

const swaggerDefinition = {
  openapi: '3.0.0',
  info: {
    title: 'Student Management & Attendance System API',
    version: '1.0.0',
    description: 'Production REST API for Campus Attendance Management, Master Data, Calendar & Workflows (MongoDB Atlas & Mongoose)',
    contact: {
      name: 'EduAttend System Engineering',
      email: 'admin@eduattend.edu',
    },
  },
  servers: [
    {
      url: `http://localhost:${env.port}/api/v1`,
      description: 'Local API Server (v1)',
    },
    {
      url: 'http://localhost:3000/api/v1',
      description: 'Frontend Dev Proxy',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [
    {
      bearerAuth: [],
    },
  ],
};

const options = {
  swaggerDefinition,
  apis: ['./src/routes/*.ts', './dist/routes/*.js'],
};

export const swaggerSpec = swaggerJSDoc(options);

export const setupSwagger = (app: Express): void => {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customCss: '.swagger-ui .topbar { display: none }',
    customSiteTitle: 'EduAttend API Docs',
  }));
  app.get('/api-docs.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
  });
  console.log(`📑 Swagger Documentation available at http://localhost:${env.port}/api-docs`);
};

export default setupSwagger;

