# realtime-hub

实时通知 + 异步任务服务。展示后端里"事件驱动 / 异步"这一块：**WebSocket 实时推送、消息队列、事务性 Outbox**。

**技术栈**：Fastify 5 · TypeScript · Kysely · PostgreSQL · pglite · BullMQ/Redis · @fastify/websocket · Vitest

## 核心：事务性 Outbox

> 业务代码写状态时，把"要发布的事件"写进同一张库表（`outbox_events`），一个后台 relay 再把未发布事件投递到队列。这样**不会出现"状态已提交但事件丢了"**的双写不一致。

```
POST /notifications
   │  一个事务里同时写入
   ├── notifications 表（状态）
   └── outbox_events 表（事件）
        │
        ▼  OutboxRelay（轮询，FOR UPDATE SKIP LOCKED）
   消息队列 Queue（接口抽象）
        │
        ▼  Worker（notification.created）
   ConnectionManager.pushToUser()
        │
        ▼  WebSocket 推送给在线用户
```

## 亮点（面试可讲）

| 主题 | 实现 |
|---|---|
| 可靠事件投递 | Outbox 模式：事件与状态同事务提交，relay 幂等发布 |
| 多实例安全轮询 | `SELECT ... FOR UPDATE SKIP LOCKED`，并发 relay 不会重复投递 |
| 队列抽象 | `Queue` 接口：进程内队列（dev/test）/ BullMQ+Redis（生产）同一套 worker 代码 |
| 实时推送 | `@fastify/websocket` + 连接管理器（presence / fanout / 死连接清理） |
| WS 鉴权 | 浏览器无法设 header，支持 `?token=` 查询参数 + `Bearer` header |
| 离线兜底 | 不在线也能收到通知（落库，REST 可查） |

## 运行

```bash
npm install
npm run dev        # http://localhost:3001（pglite + 进程内队列，零 Docker）
npm run seed       # 种子用户 alice@example.com / bob@example.com（password123）
npm test
npm run typecheck

# Swagger：http://localhost:3001/docs

# 生产：docker compose up --build（Postgres + Redis + BullMQ）
```

## 快速体验实时推送

```bash
# 终端 1：登录 bob，拿到 token
TOKEN=$(curl -s -X POST localhost:3001/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"bob@example.com","password":"password123"}' | jq -r .accessToken)

# 终端 2：bob 建立 WebSocket
npx wscat -c "ws://localhost:3001/ws?token=$TOKEN"

# 终端 3：alice 给 bob 发通知（会实时推送到终端 2）
ALICE=$(curl -s -X POST localhost:3001/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"alice@example.com","password":"password123"}' | jq -r .accessToken)
curl -s -X POST localhost:3001/notifications \
  -H "authorization: Bearer $ALICE" -H 'content-type: application/json' \
  -d '{"userId":"<bob-user-id>","type":"mention","payload":{"text":"hi"}}'
```

## API

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/auth/login` | 登录，返回 JWT |
| GET | `/ws` | WebSocket（`?token=` 或 `Authorization` 头） |
| POST | `/notifications` | 创建通知（状态 + outbox 事件同事务） |
| GET | `/notifications` | 我的通知（REST 兜底） |
| POST | `/notifications/:id/read` | 标记已读 |
| GET | `/presence` | 在线用户与连接数 |

## 设计取舍

- **为什么用 Outbox 而不是直接发队列**：直接写库 + 发队列是两次独立操作，一旦中间崩溃就会丢事件；Outbox 把"发事件"变成"从库里读"，由 relay 保证 at-least-once。
- **进程内队列 vs BullMQ**：本地开发/测试用进程内队列（无 Redis 依赖），生产换 BullMQ，worker 代码零改动。
- **投递语义是 at-least-once**：下游消费者需幂等（真实系统会加消息去重/幂等键）。
- pglite 是单连接，`SKIP LOCKED` 的多实例并发语义需切真实 Postgres 验证（同 shop-api 的取舍）。
