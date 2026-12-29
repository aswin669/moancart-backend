import type { FastifyPluginAsync } from 'fastify';

import { requireArea } from '../../../middleware/auth';
import { BadRequestError } from '../../../utils/errors';

const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

const adminUploadController: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireArea('catalog'));

  fastify.post(
    '/',
    {
      schema: {
        tags: ['Admin Upload'],
        security: [{ bearerAuth: [] }],
        summary: 'Upload a picture (multipart/form-data, field "file")',
      },
    },
    async (request, reply) => {
      const file = await request.file();
      if (!file) throw new BadRequestError('Please choose a picture');
      const result = await fastify.di.mediaStorageService.uploadImage(
        await file.toBuffer(),
      );
      return reply.status(201).send({ status: 'success', data: result });
    },
  );

  fastify.post(
    '/video',
    {
      schema: {
        tags: ['Admin Upload'],
        security: [{ bearerAuth: [] }],
        summary: 'Upload an MP4 or WebM video (multipart/form-data, field "file")',
      },
    },
    async (request, reply) => {
      const file = await request.file({ limits: { fileSize: MAX_VIDEO_BYTES } });
      if (!file) throw new BadRequestError('Please choose a video');
      const result = await fastify.di.mediaStorageService.uploadVideo(await file.toBuffer());
      return reply.status(201).send({ status: 'success', data: result });
    },
  );
};

export default adminUploadController;
