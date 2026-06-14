#!/bin/bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/yt-dlp-web/backend"
FRONTEND_DIR="$SCRIPT_DIR/yt-dlp-web"
VENV_DIR="$BACKEND_DIR/.venv"
BACKEND_PID=""
FRONTEND_PID=""
EXISTING_BACKEND_PID=""
EXISTING_FRONTEND_PID=""

require_command() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "❌ 缺少依赖命令: $1"
    exit 1
  fi
}

port_listener_pid() {
  local port="$1"
  lsof -nP -t -iTCP:"$port" -sTCP:LISTEN 2>/dev/null | head -n 1 || true
}

process_cwd() {
  local pid="$1"
  lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' | head -n 1 || true
}

process_command() {
  local pid="$1"
  ps -p "$pid" -o command= 2>/dev/null || true
}

is_project_process() {
  local pid="$1"
  local expected_dir="$2"
  [ "$(process_cwd "$pid")" = "$expected_dir" ]
}

describe_port_conflict() {
  local port="$1"
  local name="$2"
  local pid="$3"
  local command
  command="$(process_command "$pid")"

  echo "❌ $name 端口 $port 已被其他程序占用。"
  echo "   PID: $pid"
  if [ -n "$command" ]; then
    echo "   命令: $command"
  fi
  exit 1
}

wait_for_port_release() {
  local port="$1"
  local retries="${2:-20}"

  while [ "$retries" -gt 0 ]; do
    if [ -z "$(port_listener_pid "$port")" ]; then
      return 0
    fi
    sleep 0.5
    retries=$((retries - 1))
  done

  return 1
}

stop_project_process() {
  local pid="$1"
  local port="$2"
  local name="$3"

  if ! kill -0 "$pid" >/dev/null 2>&1; then
    return 0
  fi

  echo "检测到已有$name实例，先停止旧进程..."
  kill "$pid" >/dev/null 2>&1 || true

  if wait_for_port_release "$port" 20; then
    return 0
  fi

  kill -9 "$pid" >/dev/null 2>&1 || true
  if wait_for_port_release "$port" 10; then
    return 0
  fi

  echo "❌ 无法释放$name端口 $port，请稍后重试。"
  exit 1
}

resolve_existing_services() {
  local pid

  pid="$(port_listener_pid 8000)"
  if [ -n "$pid" ]; then
    if is_project_process "$pid" "$BACKEND_DIR"; then
      EXISTING_BACKEND_PID="$pid"
    else
      describe_port_conflict 8000 "后端" "$pid"
    fi
  fi

  pid="$(port_listener_pid 5173)"
  if [ -n "$pid" ]; then
    if is_project_process "$pid" "$FRONTEND_DIR"; then
      EXISTING_FRONTEND_PID="$pid"
    else
      describe_port_conflict 5173 "前端" "$pid"
    fi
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
  if [ -n "${BACKEND_PID:-}" ] || [ -n "${FRONTEND_PID:-}" ]; then
    echo ""
    echo "正在关闭服务..."
  fi

  if [ -n "${FRONTEND_PID:-}" ] && kill -0 "$FRONTEND_PID" >/dev/null 2>&1; then
    kill "$FRONTEND_PID" >/dev/null 2>&1 || true
  fi
  if [ -n "${BACKEND_PID:-}" ] && kill -0 "$BACKEND_PID" >/dev/null 2>&1; then
    kill "$BACKEND_PID" >/dev/null 2>&1 || true
  fi
}

open_app() {
  if command -v open >/dev/null 2>&1; then
    open http://localhost:5173/ >/dev/null 2>&1 || true
  fi
}

trap cleanup EXIT INT TERM

require_command python3
require_command npm
require_command lsof

resolve_existing_services

if [ -n "$EXISTING_BACKEND_PID" ] && [ -n "$EXISTING_FRONTEND_PID" ]; then
  echo "✅ 程序已经在运行，直接打开页面..."
  open_app
  exit 0
fi

if [ -n "$EXISTING_BACKEND_PID" ]; then
  stop_project_process "$EXISTING_BACKEND_PID" 8000 "后端"
fi

if [ -n "$EXISTING_FRONTEND_PID" ]; then
  stop_project_process "$EXISTING_FRONTEND_PID" 5173 "前端"
fi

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

open_app

wait
