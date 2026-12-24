import { Hono } from 'hono';
import { saveCommentSchema } from '../../shared/comments.ts';
import type { AppEnv } from '../auth/routes.ts';
import type { Database } from '../db/database.ts';
import { readBody } from '../problem.ts';
import { addComment, deleteComment, editComment, listComments } from './comments.ts';

const invalid = 'Ein Kommentar braucht Text und darf höchstens 2000 Zeichen haben';

/** Every change answers with all comments of the task. */
export function createCommentRoutes({ db }: { db: Database }) {
  const app = new Hono<AppEnv>();

  app.get('/tasks/:id/comments', (c) =>
    c.json(listComments(db, c.get('user').id, c.req.param('id'))),
  );

  app.post('/tasks/:id/comments', async (c) => {
    const { text } = await readBody(c, saveCommentSchema, invalid);
    return c.json(addComment(db, c.get('user').id, c.req.param('id'), text), 201);
  });

  app.patch('/comments/:id', async (c) => {
    const { text } = await readBody(c, saveCommentSchema, invalid);
    return c.json(editComment(db, c.get('user').id, c.req.param('id'), text));
  });

  app.delete('/comments/:id', (c) =>
    c.json(deleteComment(db, c.get('user').id, c.req.param('id'))),
  );

  return app;
}
