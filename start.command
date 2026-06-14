#!/bin/bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/yt-dlp-web/backend"
FRONTEND_DIR="$SCRIPT_DIR/yt-dlp-web"
VENV_DIR="$BACKEND_DIR/.venv"
BACKEND_PID=""
FRONTEND_PID=""

require_command() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "❌ 缺少依赖命令: $1"
    exit 1
  fi
}

check_port_free() {
  local port="$1"
  local name="$2"
  if lsof -ti:"$port" >/dev/null 2>&1; then
    echo "❌ $name 端口 $port 已被占用，请先关闭已有服务后重试。"
    exit 1
  fi
}

ensure_backend_env() {
  if [ ! -x "$VENV_DIR/bin/python" ]; then
    echo "创建后端虚拟环境..."
    python3 -m venv "$VENV_DIR"
  fi

  if ! "$VENV_DIR/bin/python" -c "import fastapi, uvicorn, yt_dlp" >/dev/null 2>&1; then
    echo "安装后端依赖..."
    "$VENV_DIR/bin/pip" install -q -r "$BACKEND_DIR/requirements.txt"
  fi
}

ensure_frontend_deps() {
  if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
    echo "安装前端依赖..."
    (cd "$FRONTEND_DIR" && npm install)
  fi
}

cleanup() {
  if [ -n "${FRONTEND_PID:-}" ] && kill -0 "$FRONTEND_PID" >/dev/null 2>&1; then
    kill "$FRONTEND_PID" >/dev/null 2>&1 || true
  fi
  if [ -n "${BACKEND_PID:-}" ] && kill -0 "$BACKEND_PID" >/dev/null 2>&1; then
    kill "$BACKEND_PID" >/dev/null 2>&1 || true
  fi
}

trap 'echo ""; echo "正在关闭服务..."; cleanup' EXIT INT TERM

require_command python3
require_command npm
require_command lsof

check_port_free 8000 "后端"
check_port_free 5173 "前端"

ensure_backend_env
ensure_frontend_deps

echo "启动后端..."
cd "$BACKEND_DIR"
"$VENV_DIR/bin/python" main.py &
BACKEND_PID=$!

sleep 2
if ! kill -0 "$BACKEND_PID" >/dev/null 2>&1; then
  echo "❌ 后端启动失败，请检查错误信息"
  exit 1
fi
echo "✅ 后端已启动 (PID: $BACKEND_PID)"

echo "启动前端..."
cd "$FRONTEND_DIR"
npm run dev &
FRONTEND_PID=$!

sleep 3
if ! kill -0 "$FRONTEND_PID" >/dev/null 2>&1; then
  echo "❌ 前端启动失败，请检查错误信息"
  exit 1
fi

echo ""
echo "=========================================="
echo "  后端: http://localhost:8000"
echo "  前端: http://localhost:5173"
echo "  最大并发下载数修改后需要重启应用"
echo "  按 Ctrl+C 停止服务器"
echo "=========================================="
echo ""

if command -v open >/dev/null 2>&1; then
  open http://localhost:5173/ >/dev/null 2>&1 || true
fi

wait
