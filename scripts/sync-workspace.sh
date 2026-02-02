#!/bin/bash
# WSL与Windows工作区同步脚本

echo "=== AI-Ledger 项目工作区同步脚本 ==="

# 检查当前分支状态
echo "当前分支:"
git branch

echo "最近的提交:"
git log --oneline -5

# 检查是否有未提交的更改
if [[ $(git status --porcelain) ]]; then
  echo "检测到未提交的更改:"
  git status --short
  
  read -p "是否要提交当前更改? (y/n) " -n 1 -r
  echo
  if [[ $REPLY =~ ^[Yy]$ ]]; then
    read -p "请输入提交信息: " commit_msg
    if [ -z "$commit_msg" ]; then
      commit_msg="Sync: WSL workspace update"
    fi
    
    git add .
    git commit -m "$commit_msg"
    echo "更改已提交"
  fi
else
  echo "没有未提交的更改"
fi

# 拉取最新代码
echo "拉取最新代码..."
git pull origin $(git branch --show-current)

# 检查依赖是否需要更新
if [ -f "package-lock.json" ]; then
  echo "检查依赖状态..."
  npm outdated
fi

echo "=== 同步完成 ==="
echo "当前状态:"
git status

echo ""
echo "提示: 在Windows端运行 'git pull' 以获取最新的更改"
echo "如果需要在Windows端测试，请确保在Windows环境下运行 'npm install'"