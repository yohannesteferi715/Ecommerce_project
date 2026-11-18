# config/__init__.py

# Disable IPv6 in urllib3 to prevent "[Errno 101] Network is unreachable"
# errors in containerized environments that lack outbound IPv6 routing.
try:
    import urllib3.util.connection as urllib3_cn
    urllib3_cn.HAS_IPV6 = False
except ImportError:
    pass
