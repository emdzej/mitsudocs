FROM busybox:stable

COPY data/ /data/

# On startup, copy data into the shared volume mount point and exit
CMD ["sh", "-c", "cp -a /data/. /mnt/data/ && echo 'Data volume populated.'"]
